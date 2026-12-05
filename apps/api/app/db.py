import hashlib
import json
import os
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx
from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.database import Database


def _encode_doc_value(val: Any) -> Any:
    if isinstance(val, datetime):
        dt = val.astimezone(UTC) if val.tzinfo else val.replace(tzinfo=UTC)
        return {"__dt__": dt.isoformat()}
    if isinstance(val, dict):
        return {k: _encode_doc_value(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_encode_doc_value(v) for v in val]
    return val


def _decode_doc_value(val: Any) -> Any:
    if isinstance(val, dict):
        if len(val) == 1 and "__dt__" in val and isinstance(val["__dt__"], str):
            dt = datetime.fromisoformat(val["__dt__"])
            return dt if dt.tzinfo else dt.replace(tzinfo=UTC)
        return {k: _decode_doc_value(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_decode_doc_value(v) for v in val]
    return val


@dataclass
class MongoStore:
    client: Any
    db: Database

    @property
    def places(self) -> Collection:
        return self.db["places"]

    @property
    def roll_history(self) -> Collection:
        return self.db["roll_history"]

    @property
    def crawl_jobs(self) -> Collection:
        return self.db["crawl_jobs"]

    @property
    def deleted_seeds(self) -> Collection:
        return self.db["deleted_seeds"]

    def ensure_indexes(self) -> None:
        self.places.create_index([("city", 1), ("district", 1)])
        self.places.create_index("dish_category")
        self.places.create_index([("place_type", 1)])
        self.places.create_index("google_place_id", sparse=True)
        self.roll_history.create_index([("unlock_at", -1), ("unlocked_early", 1)])
        self.roll_history.create_index("place_id")


class BlobBackedMongoStore(MongoStore):
    """Serverless persistent store backed by Vercel Blob JSON snapshots."""

    COLLECTIONS = ("places", "roll_history", "crawl_jobs", "deleted_seeds")

    def __init__(
        self,
        token: str,
        db_name: str = "angihomnay",
        http_client: httpx.Client | None = None,
    ) -> None:
        import mongomock

        mock_client = mongomock.MongoClient()
        super().__init__(client=mock_client, db=mock_client[db_name])
        self.token = token
        self._http_client = http_client
        digest = hashlib.sha256(token.encode("utf-8")).hexdigest()[:16]
        self._prefix = f"angihomnay-{digest}/state"
        self._loaded_blob_url: str | None = None
        self.has_remote_snapshot = False
        self.ensure_indexes()
        self.sync_from_remote()

    def _headers(self) -> dict[str, str]:
        return {
            "authorization": f"Bearer {self.token}",
            "x-api-version": "7",
        }

    def _request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        if self._http_client is not None:
            return self._http_client.request(method, url, **kwargs)
        with httpx.Client(follow_redirects=True, timeout=8.0) as client:
            return client.request(method, url, **kwargs)

    def _list_blobs(self) -> list[dict[str, Any]]:
        res = self._request(
            "GET",
            "https://blob.vercel-storage.com",
            params={"prefix": self._prefix, "limit": "10"},
            headers=self._headers(),
        )
        if res.status_code != 200:
            return []
        body = res.json()
        return list(body.get("blobs") or [])

    def sync_from_remote(self) -> bool:
        try:
            blobs = self._list_blobs()
            if not blobs:
                self.has_remote_snapshot = False
                return False

            self.has_remote_snapshot = True
            latest = max(blobs, key=lambda b: str(b.get("uploadedAt", "")))
            latest_url = str(latest.get("url") or "")
            if not latest_url or latest_url == self._loaded_blob_url:
                return False

            get_res = self._request(
                "GET",
                latest_url,
                headers={"Cache-Control": "no-cache"},
            )
            if get_res.status_code != 200:
                return False

            snapshot = _decode_doc_value(json.loads(get_res.content.decode("utf-8")))
            if not isinstance(snapshot, dict):
                return False

            for coll_name in self.COLLECTIONS:
                coll = self.db[coll_name]
                coll.delete_many({})
                docs = snapshot.get(coll_name)
                if isinstance(docs, list) and docs:
                    coll.insert_many(docs)

            self._loaded_blob_url = latest_url
            return True
        except Exception:
            return False

    def save_snapshot(self) -> None:
        try:
            existing_blobs = self._list_blobs()
            payload = {
                coll_name: _encode_doc_value(list(self.db[coll_name].find({})))
                for coll_name in self.COLLECTIONS
            }
            raw_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            put_res = self._request(
                "PUT",
                f"https://blob.vercel-storage.com/{self._prefix}.json",
                headers={
                    **self._headers(),
                    "x-content-type": "application/json",
                    "x-add-random-suffix": "1",
                    "x-cache-control-max-age": "0",
                },
                content=raw_bytes,
            )
            if put_res.status_code != 200:
                return

            new_url = str(put_res.json().get("url") or "")
            if new_url:
                self._loaded_blob_url = new_url
                self.has_remote_snapshot = True

            stale_urls = [
                str(b["url"])
                for b in existing_blobs
                if b.get("url") and str(b["url"]) != new_url
            ]
            if stale_urls:
                self._request(
                    "POST",
                    "https://blob.vercel-storage.com/delete",
                    headers=self._headers(),
                    json={"urls": stale_urls},
                )
        except Exception:
            pass


def create_mongo_store(uri: str, db_name: str) -> MongoStore:
    is_local_uri = "127.0.0.1" in uri or "localhost" in uri
    if not (os.getenv("VERCEL") and is_local_uri):
        try:
            client: Any = MongoClient(
                uri,
                serverSelectionTimeoutMS=2500,
                connectTimeoutMS=2500,
            )
            client.admin.command("ping")
            store = MongoStore(client=client, db=client[db_name])
            store.ensure_indexes()
            return store
        except Exception:
            if not (os.getenv("VERCEL") or is_local_uri):
                raise

    blob_token = os.getenv("BLOB_READ_WRITE_TOKEN", "").strip()
    if blob_token:
        return BlobBackedMongoStore(token=blob_token, db_name=db_name)

    import mongomock

    mock_client = mongomock.MongoClient()
    fallback_store = MongoStore(client=mock_client, db=mock_client[db_name])
    fallback_store.ensure_indexes()
    return fallback_store
