import mongomock
from fastapi.testclient import TestClient

from app.db import MongoStore
from app.main import create_app


def build_client() -> TestClient:
    mongo_client = mongomock.MongoClient()
    store = MongoStore(client=mongo_client, db=mongo_client["angihomnay_api_test"])
    store.ensure_indexes()
    app = create_app(store=store, seed_defaults=True)
    return TestClient(app)


def test_full_flow_draw_6_cards_update_price_note_commit_3d_lock_and_crawl():
    client = build_client()

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["app"] == "AnGiHomNay"

    # Seeded Can Tho places exist
    places_res = client.get("/places")
    assert places_res.status_code == 200
    places = places_res.json()
    assert len(places) >= 12

    # Draw 6 cards
    draw_res = client.post("/roll/draw", json={"card_count": 6})
    assert draw_res.status_code == 200
    draw_body = draw_res.json()
    assert len(draw_body["cards"]) == 6
    first_card = draw_body["cards"][0]
    place_id = first_card["place"]["id"]
    assert first_card["corner_glow_hex"].startswith("#")
    assert first_card["rarity"] in ("common", "rare", "epic", "legendary")

    # User updates actual price, place_type & personal note on the revealed card
    patch_res = client.patch(
        f"/places/{place_id}",
        json={
            "user_price": 32000,
            "user_note": "Quán ruột hẻm Cần Thơ, thêm chả ngon",
            "is_favorite": True,
            "place_type": "Ven đường",
        },
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()
    assert patched["effective_price"] == 32000
    assert patched["user_note"] == "Quán ruột hẻm Cần Thơ, thêm chả ngon"
    assert patched["is_favorite"] is True
    assert patched["place_type"] == "Ven đường"

    # Commit eating this dish -> activates 3-day lock
    commit_res = client.post(
        "/roll/commit",
        json={"place_id": place_id, "spent_price": 32000},
    )
    assert commit_res.status_code == 201
    hist = commit_res.json()
    assert hist["is_active_lock"] is True

    # Next draw excludes the locked place
    draw2_res = client.post("/roll/draw", json={"card_count": 6})
    assert draw2_res.status_code == 200
    assert draw2_res.json()["excluded_locked_count"] == 1
    assert all(c["place"]["id"] != place_id for c in draw2_res.json()["cards"])

    # Unlock early from history tab
    unlock_res = client.delete(f"/roll/history/{hist['id']}")
    assert unlock_res.status_code == 200
    assert unlock_res.json() == {"unlocked": True}

    draw3_res = client.post("/roll/draw", json={"card_count": 6})
    assert draw3_res.json()["excluded_locked_count"] == 0

    # Crawler endpoint for Can Tho
    crawl_res = client.post(
        "/crawler/google-maps",
        json={"query": "hủ tiếu Cái Răng", "district": "Cái Răng", "limit": 3},
    )
    assert crawl_res.status_code == 200
    assert crawl_res.json()["crawled_count"] >= 1


def test_seeded_places_include_all_5_venue_presets_and_completed_dataset():
    from pathlib import Path
    from app.services import crawler

    crawler_source = Path(crawler.__file__).read_text(encoding="utf-8")
    assert "# TODO" not in crawler_source

    client = build_client()
    places_res = client.get("/places")
    assert places_res.status_code == 200
    places = places_res.json()

    place_types = {p["place_type"] for p in places}
    assert {"Quán ăn", "Quán nhậu", "Ven đường", "Nhà hàng", "Quán nước"}.issubset(
        place_types
    )

    expected_17_names = {
        "Vịt nấu chao Thành Giao",
        "Cà ri vịt Thanh Hiền",
        "Bún mắm 178",
        "Nhà của Đậu",
        "Hủ tiếu Dì tư",
        "Lẩu bò Tròn",
        "Cơm gà Huỳnh Nhựt",
        "Cà phê da beo",
        "Phở Quỳnh Giao",
        "Cơm tấm Thu Vân",
        "Bò Nhúng Giấm Ngọc Phát",
        "Cơm tấm 504 (3/2)",
        "Lẩu Dê Đệ Nhất",
        "Quán 51",
        "The 80s icafe (Trần Hoàng Na)",
        "Là Cafe Premium (3/2)",
        "Nhà cafe - Study space (3/2)",
    }
    by_name = {p["name"]: p for p in places}
    assert set(by_name.keys()) == expected_17_names

    assert by_name["Bò Nhúng Giấm Ngọc Phát"]["place_type"] == "Quán nhậu"
    assert by_name["Phở Quỳnh Giao"]["place_type"] == "Quán ăn"
    assert by_name["The 80s icafe (Trần Hoàng Na)"]["place_type"] == "Quán nước"
    assert by_name["Là Cafe Premium (3/2)"]["place_type"] == "Quán nước"
    assert by_name["Nhà cafe - Study space (3/2)"]["place_type"] == "Quán nước"
    assert by_name["Quán 51"]["dish_name"] == "Trứng non xào ngồng tỏi sốt mắm"


def test_create_custom_place_type_and_filter_places_and_roll():
    client = build_client()

    create_res = client.post(
        "/places",
        json={
            "name": "Bánh Tráng Trộn Xe Đẩy",
            "dish_name": "Bánh tráng trộn sa tế",
            "dish_category": "Bánh/Ăn vặt",
            "place_type": "Xe đẩy vỉa hè",
            "district": "Ninh Kiều",
            "address": "Hẻm 51, Ninh Kiều, Cần Thơ",
            "reference_price": 25000,
            "discount_percent": 0,
            "user_note": "Bán buổi tối",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["place_type"] == "Xe đẩy vỉa hè"

    filtered_res = client.get("/places", params={"place_type": "Xe đẩy vỉa hè"})
    assert filtered_res.status_code == 200
    filtered = filtered_res.json()
    assert len(filtered) == 1
    assert filtered[0]["id"] == created["id"]

    roll_custom = client.post(
        "/roll/draw",
        json={"card_count": 6, "place_type": "Xe đẩy vỉa hè"},
    )
    assert roll_custom.status_code == 200
    cards_custom = roll_custom.json()["cards"]
    assert len(cards_custom) == 1
    assert cards_custom[0]["place"]["place_type"] == "Xe đẩy vỉa hè"

    roll_nhau = client.post(
        "/roll/draw",
        json={"card_count": 6, "place_type": "Quán nhậu"},
    )
    assert roll_nhau.status_code == 200
    cards_nhau = roll_nhau.json()["cards"]
    assert len(cards_nhau) >= 1
    assert all(c["place"]["place_type"] == "Quán nhậu" for c in cards_nhau)


def test_seed_backfills_missing_place_type_and_syncs_can_tho_dataset():
    from app.services.places import PlaceService

    mongo_client = mongomock.MongoClient()
    store = MongoStore(client=mongo_client, db=mongo_client["angihomnay_legacy_test"])
    store.ensure_indexes()
    store.places.insert_many(
        [
            {
                "_id": "legacy-1",
                "name": "Quán Cũ Cần Thơ",
                "dish_name": "Cơm tấm",
                "dish_category": "Cơm",
                "district": "Ninh Kiều",
                "address": "Ninh Kiều, Cần Thơ",
                "reference_price": 30000,
            },
            {
                "_id": "stale-seed-1",
                "name": "Quán 51",
                "dish_name": "Món cũ",
                "dish_category": "Lẩu/Nướng",
                "place_type": "Quán ăn",
                "district": "Ninh Kiều",
                "address": "Địa chỉ cũ",
                "reference_price": 90000,
                "user_note": "Note cũ",
                "is_favorite": True,
                "source": "seed_can_tho",
            },
            {
                "_id": "obsolete-seed-1",
                "name": "Bánh Cống Cô Út",
                "dish_name": "Bánh cống",
                "dish_category": "Bánh/Ăn vặt",
                "place_type": "Quán ăn",
                "district": "Ninh Kiều",
                "address": "86/38 Lý Tự Trọng",
                "reference_price": 35000,
                "source": "seed_can_tho",
            },
            {
                "_id": "manual-same-name",
                "name": "Phở Quỳnh Giao",
                "dish_name": "Món cũ",
                "dish_category": "Bún/Phở",
                "place_type": "Quán ăn",
                "district": "Ninh Kiều",
                "address": "Địa chỉ cũ",
                "reference_price": 35000,
                "user_note": "Ghi chú riêng của user",
                "is_favorite": True,
                "source": "manual",
            },
        ]
    )

    service = PlaceService(store=store)
    inserted = service.seed_can_tho_defaults_if_empty()
    assert inserted == 15

    assert store.places.find_one({"_id": "obsolete-seed-1"}) is None

    legacy_doc = store.places.find_one({"_id": "legacy-1"})
    assert legacy_doc is not None
    assert legacy_doc["place_type"] == "Quán ăn"

    synced_seed = store.places.find_one({"_id": "stale-seed-1"})
    assert synced_seed is not None
    assert synced_seed["dish_name"] == "Trứng non xào ngồng tỏi sốt mắm"
    assert synced_seed["place_type"] == "Quán nhậu"
    assert synced_seed["user_note"] == "Quán lâu đời, p/p , giá mắc nhưng đồ nhiều, ngon"
    assert synced_seed["is_favorite"] is False

    manual_doc = store.places.find_one({"_id": "manual-same-name"})
    assert manual_doc is not None
    assert manual_doc["dish_name"] == "Phở & bún bò nạm gân"
    assert manual_doc["user_note"] == "Ghi chú riêng của user"
    assert manual_doc["is_favorite"] is True

    # Running again is idempotent (0 new inserts)
    assert service.seed_can_tho_defaults_if_empty() == 0

    filtered = service.list_places(place_type="Quán ăn")
    assert any(p.id == "legacy-1" for p in filtered)


def test_update_all_place_fields_and_clear_user_price_persists_across_seed_sync():
    from app.services.places import PlaceService

    mongo_client = mongomock.MongoClient()
    store = MongoStore(client=mongo_client, db=mongo_client["angihomnay_full_update_test"])
    store.ensure_indexes()
    app = create_app(store=store, seed_defaults=True)
    client = TestClient(app)

    places = client.get("/places").json()
    target = next(p for p in places if p["name"] == "Bò Nhúng Giấm Ngọc Phát")
    place_id = target["id"]

    patch_res = client.patch(
        f"/places/{place_id}",
        json={
            "name": "Bò Nhúng Giấm Ngọc Phát Mới",
            "dish_name": "Bò nhúng giấm đặc biệt",
            "dish_category": "Món nước",
            "place_type": "Nhà hàng",
            "district": "Cái Răng",
            "address": "99 Phạm Hùng, Cái Răng, Cần Thơ",
            "rating": 4.9,
            "reference_price": 155000,
            "user_price": 135000,
            "discount_percent": 12,
            "meal_times": ["trua", "toi", "dem"],
            "is_favorite": True,
            "user_note": "Bò mềm, nước giấm thanh",
            "google_maps_url": "https://maps.google.com/?cid=12345",
        },
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["name"] == "Bò Nhúng Giấm Ngọc Phát Mới"
    assert updated["dish_name"] == "Bò nhúng giấm đặc biệt"
    assert updated["dish_category"] == "Món nước"
    assert updated["place_type"] == "Nhà hàng"
    assert updated["district"] == "Cái Răng"
    assert updated["address"] == "99 Phạm Hùng, Cái Răng, Cần Thơ"
    assert updated["rating"] == 4.9
    assert updated["reference_price"] == 155000
    assert updated["user_price"] == 135000
    assert updated["effective_price"] == 135000
    assert updated["meal_times"] == ["trua", "toi", "dem"]
    assert updated["is_favorite"] is True
    assert updated["user_note"] == "Bò mềm, nước giấm thanh"
    assert updated["google_maps_url"] == "https://maps.google.com/?cid=12345"
    assert updated["rarity"] == "legendary"

    # Explicitly clearing user_price falls back effective_price to reference_price
    clear_price_res = client.patch(
        f"/places/{place_id}",
        json={"user_price": None},
    )
    assert clear_price_res.status_code == 200
    cleared = clear_price_res.json()
    assert cleared["user_price"] is None
    assert cleared["effective_price"] == 155000

    # Simulated server restart seed sync must NOT overwrite or duplicate renamed seed place
    service = PlaceService(store=store)
    assert service.seed_can_tho_defaults_if_empty() == 0

    after_sync = client.get("/places").json()
    names = [p["name"] for p in after_sync]
    assert "Bò Nhúng Giấm Ngọc Phát Mới" in names
    assert "Bò Nhúng Giấm Ngọc Phát" not in names
    persisted = next(p for p in after_sync if p["id"] == place_id)
    assert persisted["dish_name"] == "Bò nhúng giấm đặc biệt"
    assert persisted["address"] == "99 Phạm Hùng, Cái Răng, Cần Thơ"
    assert persisted["effective_price"] == 155000


def test_delete_seeded_place_removes_it_and_does_not_resurrect_on_seed_sync():
    from app.services.places import PlaceService

    mongo_client = mongomock.MongoClient()
    store = MongoStore(client=mongo_client, db=mongo_client["angihomnay_delete_test"])
    store.ensure_indexes()
    app = create_app(store=store, seed_defaults=True)
    client = TestClient(app)

    places = client.get("/places").json()
    target = next(p for p in places if p["name"] == "Quán 51")
    place_id = target["id"]

    del_res = client.delete(f"/places/{place_id}")
    assert del_res.status_code == 200
    assert del_res.json() == {"deleted": True}

    del_again = client.delete(f"/places/{place_id}")
    assert del_again.status_code == 404

    service = PlaceService(store=store)
    assert service.seed_can_tho_defaults_if_empty() == 0

    remaining_names = [p["name"] for p in client.get("/places").json()]
    assert "Quán 51" not in remaining_names


def test_vercel_api_prefix_routes_work_identically():
    client = build_client()
    assert client.get("/api/health").status_code == 200
    places_res = client.get("/api/places")
    assert places_res.status_code == 200
    assert len(places_res.json()) == 17
    draw_res = client.post("/api/roll/draw", json={"card_count": 6})
    assert draw_res.status_code == 200
    assert draw_res.json()["total_eligible_pool"] == 17


def test_deterministic_seed_ids_prevent_404_across_separate_instances():
    client_instance_a = build_client()
    client_instance_b = build_client()

    places_a = client_instance_a.get("/api/places").json()
    bun_mam = next(p for p in places_a if p["name"] == "Bún mắm 178")

    # Request routed to a separate cold instance B must find the deterministic seed ID
    patch_res = client_instance_b.patch(
        f"/api/places/{bun_mam['id']}",
        json={
            "name": "Bún mắm 173",
            "dish_name": "Bún mắm thập cẩm",
            "address": "594 Đ. 30 Tháng 4, Tân An, Cần Thơ",
        },
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Bún mắm 173"


def test_blob_backed_mongo_store_persists_mutations_and_datetimes_across_cold_instances():
    import httpx
    from app.db import BlobBackedMongoStore

    blobs: dict[str, tuple[str, bytes]] = {}
    seq = 0

    def blob_handler(request: httpx.Request) -> httpx.Response:
        nonlocal seq
        if request.method == "GET" and request.url.host == "blob.vercel-storage.com":
            prefix = request.url.params.get("prefix", "")
            matched = [
                {
                    "url": url,
                    "pathname": pathname,
                    "uploadedAt": f"2026-11-26T14:00:{idx:02d}Z",
                }
                for idx, (url, (pathname, _body)) in enumerate(blobs.items())
                if pathname.startswith(prefix)
            ]
            return httpx.Response(200, json={"blobs": matched, "hasMore": False})

        if request.method == "PUT" and request.url.host == "blob.vercel-storage.com":
            seq += 1
            pathname = request.url.path.lstrip("/")
            url = f"https://mock-store.public.blob.vercel-storage.com/{pathname}-{seq}.json"
            blobs[url] = (pathname, request.content)
            return httpx.Response(
                200,
                json={
                    "url": url,
                    "downloadUrl": url,
                    "pathname": pathname,
                    "contentType": "application/json",
                    "contentDisposition": "inline",
                },
            )

        if request.method == "POST" and request.url.path == "/delete":
            import json as _json

            payload = _json.loads(request.content.decode("utf-8"))
            for u in payload.get("urls", []):
                blobs.pop(u, None)
            return httpx.Response(200, json={})

        if request.method == "GET" and request.url.host.endswith(".blob.vercel-storage.com"):
            base_url = f"{request.url.scheme}://{request.url.host}{request.url.path}"
            if base_url in blobs:
                return httpx.Response(200, content=blobs[base_url][1])
            return httpx.Response(404)

        return httpx.Response(404)

    transport = httpx.MockTransport(blob_handler)

    # Instance 1: seeds 17 places, updates Bún mắm 178 -> Bún mắm 173, and commits 3-day lock
    store_1 = BlobBackedMongoStore(
        token="vercel_blob_rw_test_token",
        db_name="angihomnay",
        http_client=httpx.Client(transport=transport),
    )
    client_1 = TestClient(create_app(store=store_1, seed_defaults=True))
    places_1 = client_1.get("/api/places").json()
    target = next(p for p in places_1 if p["name"] == "Bún mắm 178")

    patch_res = client_1.patch(
        f"/api/places/{target['id']}",
        json={
            "name": "Bún mắm 173",
            "dish_name": "Bún mắm thập cẩm",
            "user_note": "Chuẩn mắm miền Tây, topping heo quay mực tôm đầy đặn",
        },
    )
    assert patch_res.status_code == 200

    commit_res = client_1.post(
        "/api/roll/commit",
        json={"place_id": target["id"], "spent_price": 45000},
    )
    assert commit_res.status_code == 201

    # Instance 2: brand-new cold start reading from the same Vercel Blob store
    store_2 = BlobBackedMongoStore(
        token="vercel_blob_rw_test_token",
        db_name="angihomnay",
        http_client=httpx.Client(transport=transport),
    )
    client_2 = TestClient(create_app(store=store_2, seed_defaults=True))

    places_2 = client_2.get("/api/places").json()
    names_2 = {p["name"]: p for p in places_2}
    assert "Bún mắm 173" in names_2
    assert "Bún mắm 178" not in names_2
    assert names_2["Bún mắm 173"]["is_locked_3d"] is True

    draw_2 = client_2.post("/api/roll/draw", json={"card_count": 6}).json()
    assert draw_2["excluded_locked_count"] == 1
    assert all(c["place"]["id"] != target["id"] for c in draw_2["cards"])



