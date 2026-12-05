import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import quote_plus

import httpx

from app.db import MongoStore
from app.schemas import (
    CrawlGoogleMapsRequest,
    CrawlGoogleMapsResponse,
    PlaceCreate,
    PlaceOut,
    PlaceUpdate,
)
from app.services.crawler import (
    CAN_THO_PLACES_DATASET,
    crawl_google_maps_can_tho,
)
from app.services.rarity import compute_rarity


class PlaceService:
    def __init__(self, store: MongoStore, cooldown_days: int = 3) -> None:
        self.store = store
        self.cooldown_days = cooldown_days

    def seed_can_tho_defaults_if_empty(self) -> int:
        self.store.places.update_many(
            {"place_type": {"$exists": False}},
            {"$set": {"place_type": "Quán ăn"}},
        )
        deleted_keys = {
            str(d["seed_key"]).lower()
            for d in self.store.deleted_seeds.find({}, {"seed_key": 1})
            if d.get("seed_key")
        }
        active_seed_keys_lower = {
            item["name"].lower() for item in CAN_THO_PLACES_DATASET
        }
        for old_seed in list(self.store.places.find({"source": "seed_can_tho"})):
            old_key = str(old_seed.get("seed_key") or old_seed.get("name") or "").lower()
            if old_key not in active_seed_keys_lower and not old_seed.get("user_edited"):
                self.store.places.delete_one({"_id": old_seed["_id"]})

        now = datetime.now(UTC)
        inserted = 0
        for item in CAN_THO_PLACES_DATASET:
            seed_key = item["name"]
            if seed_key.lower() in deleted_keys:
                continue
            raw_query = f"{item['name']} {item['address']}"
            q_url = f"https://www.google.com/maps/search/?api=1&query={quote_plus(raw_query)}"
            synced_fields: dict[str, Any] = {
                "seed_key": seed_key,
                "dish_name": item["dish_name"],
                "dish_category": item["dish_category"],
                "place_type": item.get("place_type", "Quán ăn"),
                "city": item.get("city", "Cần Thơ"),
                "district": item["district"],
                "address": item["address"],
                "latitude": item.get("latitude"),
                "longitude": item.get("longitude"),
                "rating": float(item["rating"]),
                "review_count": int(item["review_count"]),
                "reference_price": int(item["reference_price"]),
                "discount_percent": int(item.get("discount_percent", 0)),
                "meal_times": list(item.get("meal_times", ["trua", "toi"])),
                "google_maps_url": q_url,
                "updated_at": now,
            }
            ci_pattern = re.compile(f"^{re.escape(seed_key)}$", re.IGNORECASE)
            existing = self.store.places.find_one(
                {"$or": [{"seed_key": ci_pattern}, {"name": ci_pattern}]}
            )
            if existing:
                if existing.get("user_edited"):
                    if not existing.get("seed_key"):
                        self.store.places.update_one(
                            {"_id": existing["_id"]},
                            {"$set": {"seed_key": seed_key}},
                        )
                    continue
                if existing.get("source") == "seed_can_tho":
                    synced_fields["name"] = item["name"]
                    synced_fields["user_note"] = item.get("user_note", "")
                    synced_fields["is_favorite"] = bool(item.get("is_favorite", False))
                self.store.places.update_one(
                    {"_id": existing["_id"]},
                    {"$set": synced_fields},
                )
            else:
                det_id = str(
                    uuid.uuid5(
                        uuid.NAMESPACE_DNS,
                        f"angihomnay-seed:{seed_key.strip().lower()}",
                    )
                )
                self.store.places.insert_one(
                    {
                        "_id": det_id,
                        "name": item["name"],
                        **synced_fields,
                        "user_price": None,
                        "user_note": item.get("user_note", ""),
                        "is_favorite": bool(item.get("is_favorite", False)),
                        "source": "seed_can_tho",
                        "user_edited": False,
                    }
                )
                inserted += 1
        return inserted

    def get_active_lock_map(self, now: datetime | None = None) -> dict[str, datetime]:
        current = now or datetime.now(UTC)
        rows = self.store.roll_history.find(
            {
                "unlocked_early": False,
                "unlock_at": {"$gt": current},
            }
        )
        lock_map: dict[str, datetime] = {}
        for row in rows:
            pid = str(row["place_id"])
            unlock_at = row["unlock_at"]
            if unlock_at.tzinfo is None:
                unlock_at = unlock_at.replace(tzinfo=UTC)
            if pid not in lock_map or unlock_at > lock_map[pid]:
                lock_map[pid] = unlock_at
        return lock_map

    def list_places(
        self,
        district: str | None = None,
        dish_category: str | None = None,
        max_price: int | None = None,
        place_type: str | None = None,
    ) -> list[PlaceOut]:
        query: dict[str, Any] = {}
        if district and district.strip() and district != "Tất cả":
            query["district"] = district.strip()
        if dish_category and dish_category.strip() and dish_category != "Tất cả":
            query["dish_category"] = dish_category.strip()
        if place_type and place_type.strip() and place_type != "Tất cả":
            query["place_type"] = place_type.strip()

        rows = list(
            self.store.places.find(query).sort([("updated_at", -1), ("rating", -1)])
        )
        lock_map = self.get_active_lock_map()
        out = [self.to_place_out(r, lock_map) for r in rows]
        if max_price is not None:
            out = [p for p in out if p.effective_price <= max_price]
        return out

    def get_place(self, place_id: str) -> PlaceOut | None:
        row = self.store.places.find_one({"_id": place_id})
        if not row:
            return None
        return self.to_place_out(row, self.get_active_lock_map())

    def create_place(self, payload: PlaceCreate) -> PlaceOut:
        now = datetime.now(UTC)
        doc_id = str(uuid.uuid4())
        maps_url = payload.google_maps_url.strip() or (
            f"https://www.google.com/maps/search/?api=1&query="
            f"{quote_plus(f'{payload.name} {payload.district} {payload.city}')}"
        )
        doc = {
            "_id": doc_id,
            "name": payload.name.strip(),
            "dish_name": payload.dish_name.strip(),
            "dish_category": payload.dish_category.strip(),
            "place_type": payload.place_type.strip() or "Quán ăn",
            "city": payload.city.strip() or "Cần Thơ",
            "district": payload.district.strip() or "Ninh Kiều",
            "address": payload.address.strip() or f"{payload.district}, {payload.city}",
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "rating": payload.rating,
            "review_count": payload.review_count,
            "reference_price": payload.reference_price,
            "user_price": payload.user_price,
            "discount_percent": payload.discount_percent,
            "user_note": payload.user_note.strip(),
            "is_favorite": payload.is_favorite,
            "meal_times": payload.meal_times or ["trua", "toi"],
            "google_maps_url": maps_url,
            "source": "manual",
            "updated_at": now,
        }
        self.store.places.insert_one(doc)
        return self.to_place_out(doc, self.get_active_lock_map())

    def update_place(self, place_id: str, patch: PlaceUpdate) -> PlaceOut | None:
        existing = self.store.places.find_one({"_id": place_id})
        if not existing:
            return None

        updates: dict[str, Any] = {
            "updated_at": datetime.now(UTC),
            "user_edited": True,
        }
        if existing.get("source") == "seed_can_tho" and not existing.get("seed_key"):
            updates["seed_key"] = str(existing.get("name", ""))

        if patch.name is not None and patch.name.strip():
            updates["name"] = patch.name.strip()
        if patch.dish_name is not None and patch.dish_name.strip():
            updates["dish_name"] = patch.dish_name.strip()
        if patch.dish_category is not None and patch.dish_category.strip():
            updates["dish_category"] = patch.dish_category.strip()
        if patch.place_type is not None and patch.place_type.strip():
            updates["place_type"] = patch.place_type.strip()
        if patch.district is not None and patch.district.strip():
            updates["district"] = patch.district.strip()
        if patch.address is not None:
            updates["address"] = patch.address.strip()
        if patch.rating is not None:
            updates["rating"] = float(patch.rating)
        if patch.reference_price is not None:
            updates["reference_price"] = patch.reference_price
        if "user_price" in patch.model_fields_set:
            updates["user_price"] = patch.user_price
        if patch.discount_percent is not None:
            updates["discount_percent"] = patch.discount_percent
        if patch.meal_times is not None:
            updates["meal_times"] = patch.meal_times or ["trua", "toi"]
        if patch.user_note is not None:
            updates["user_note"] = patch.user_note.strip()
        if patch.is_favorite is not None:
            updates["is_favorite"] = patch.is_favorite
        if patch.google_maps_url is not None:
            updates["google_maps_url"] = patch.google_maps_url.strip()

        self.store.places.update_one({"_id": place_id}, {"$set": updates})
        updated = self.store.places.find_one({"_id": place_id})
        return self.to_place_out(updated, self.get_active_lock_map()) if updated else None

    def delete_place(self, place_id: str) -> bool:
        existing = self.store.places.find_one({"_id": place_id})
        if not existing:
            return False
        if existing.get("source") == "seed_can_tho" or existing.get("seed_key"):
            seed_key = str(existing.get("seed_key") or existing.get("name") or "")
            if seed_key:
                self.store.deleted_seeds.update_one(
                    {"seed_key": seed_key},
                    {"$set": {"seed_key": seed_key}},
                    upsert=True,
                )
        res = self.store.places.delete_one({"_id": place_id})
        return res.deleted_count > 0

    def crawl_and_upsert(
        self,
        req: CrawlGoogleMapsRequest,
        http_client: httpx.Client | None = None,
    ) -> CrawlGoogleMapsResponse:
        mode, crawled = crawl_google_maps_can_tho(
            query=req.query,
            district=req.district,
            city=req.city,
            limit=req.limit,
            http_client=http_client,
        )
        now = datetime.now(UTC)
        inserted = 0
        updated = 0
        saved_docs: list[dict[str, Any]] = []

        for item in crawled:
            existing = self.store.places.find_one(
                {"name": item.name, "district": item.district}
            )
            if existing:
                self.store.places.update_one(
                    {"_id": existing["_id"]},
                    {
                        "$set": {
                            "rating": item.rating,
                            "review_count": item.review_count,
                            "google_maps_url": item.google_maps_url,
                            "updated_at": now,
                        }
                    },
                )
                refreshed = self.store.places.find_one({"_id": existing["_id"]})
                if refreshed:
                    saved_docs.append(refreshed)
                updated += 1
            else:
                doc = {
                    "_id": str(uuid.uuid4()),
                    "name": item.name,
                    "dish_name": item.dish_name,
                    "dish_category": item.dish_category,
                    "place_type": item.place_type,
                    "city": item.city,
                    "district": item.district,
                    "address": item.address,
                    "latitude": item.latitude,
                    "longitude": item.longitude,
                    "rating": item.rating,
                    "review_count": item.review_count,
                    "reference_price": item.reference_price,
                    "user_price": None,
                    "discount_percent": item.discount_percent,
                    "user_note": f"Tìm từ Google Map ({req.query})",
                    "is_favorite": False,
                    "meal_times": item.meal_times,
                    "google_maps_url": item.google_maps_url,
                    "source": "google_maps_crawler",
                    "updated_at": now,
                }
                self.store.places.insert_one(doc)
                saved_docs.append(doc)
                inserted += 1

        self.store.crawl_jobs.insert_one(
            {
                "_id": str(uuid.uuid4()),
                "query": req.query,
                "district": req.district,
                "mode": mode,
                "crawled_count": len(crawled),
                "inserted_count": inserted,
                "updated_count": updated,
                "created_at": now,
            }
        )

        lock_map = self.get_active_lock_map(now)
        return CrawlGoogleMapsResponse(
            query=req.query,
            district=req.district,
            crawled_count=len(crawled),
            inserted_count=inserted,
            updated_count=updated,
            mode=mode,  # type: ignore[arg-type]
            places=[self.to_place_out(d, lock_map) for d in saved_docs],
        )

    @staticmethod
    def to_place_out(
        row: dict[str, Any],
        lock_map: dict[str, datetime] | None = None,
    ) -> PlaceOut:
        pid = str(row["_id"])
        ref_price = int(row.get("reference_price", 35000))
        user_price = (
            int(row["user_price"])
            if row.get("user_price") is not None
            else None
        )
        effective_price = user_price if user_price is not None else ref_price
        rating = float(row.get("rating", 4.3))
        is_fav = bool(row.get("is_favorite", False))
        raw_discount = int(row.get("discount_percent", 0))

        rarity, skin_name, _glow, eff_discount = compute_rarity(
            rating=rating,
            is_favorite=is_fav,
            discount_percent=raw_discount,
            reference_price=ref_price,
            user_price=user_price,
        )
        unlock_at = (lock_map or {}).get(pid)

        return PlaceOut(
            id=pid,
            name=str(row["name"]),
            dish_name=str(row.get("dish_name", row["name"])),
            dish_category=str(row.get("dish_category", "Món nước")),
            place_type=str(row.get("place_type") or "Quán ăn"),
            city=str(row.get("city", "Cần Thơ")),
            district=str(row.get("district", "Ninh Kiều")),
            address=str(row.get("address", "")),
            latitude=row.get("latitude"),
            longitude=row.get("longitude"),
            rating=rating,
            review_count=int(row.get("review_count", 20)),
            reference_price=ref_price,
            user_price=user_price,
            effective_price=effective_price,
            discount_percent=eff_discount,
            user_note=str(row.get("user_note", "")),
            is_favorite=is_fav,
            meal_times=list(row.get("meal_times", ["trua", "toi"])),
            google_maps_url=str(row.get("google_maps_url", "")),
            source=row.get("source", "seed_can_tho"),
            rarity=rarity,
            skin_name=skin_name,
            is_locked_3d=unlock_at is not None,
            unlock_at=unlock_at,
            updated_at=row.get("updated_at", datetime.now(UTC)),
        )
