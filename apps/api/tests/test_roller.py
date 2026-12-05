import random
from datetime import UTC, datetime, timedelta

import mongomock

from app.db import MongoStore
from app.schemas import RollCommitRequest, RollDrawRequest
from app.services.places import PlaceService
from app.services.rarity import compute_rarity
from app.services.roller import RollerService


def _build_services():
    client = mongomock.MongoClient()
    store = MongoStore(client=client, db=client["angihomnay_test"])
    store.ensure_indexes()
    place_service = PlaceService(store=store, cooldown_days=3)
    place_service.seed_can_tho_defaults_if_empty()
    roller = RollerService(
        store=store, place_service=place_service, cooldown_days=3
    )
    return place_service, roller


def test_rarity_tiers_and_discount_upgrade():
    tier, skin, glow, disc = compute_rarity(
        rating=4.8,
        is_favorite=True,
        discount_percent=10,
        reference_price=100000,
        user_price=70000,
    )
    assert tier == "legendary"
    assert disc == 30
    assert glow == "#F59E0B"
    assert "Gold Foil" in skin


def test_three_day_non_repeat_exclusion_and_expiry():
    _places, roller = _build_services()
    base_time = datetime(2026, 11, 21, 12, 0, tzinfo=UTC)

    draw1 = roller.draw_cards(
        RollDrawRequest(card_count=6),
        now=base_time,
        rng=random.Random(42),
    )
    assert len(draw1.cards) == 6
    chosen_id = draw1.cards[0].place.id

    # Commit the chosen dish -> locks for 3 days (72 hours)
    hist = roller.commit_roll(
        RollCommitRequest(
            place_id=chosen_id,
            spent_price=39000,
            note="Ngon, nước lèo đậm đà",
        ),
        now=base_time,
    )
    assert hist.is_active_lock is True

    # Draw 1 day later & 2.9 days later -> chosen_id MUST NOT appear in any of 20 draws
    for hours_later in (2, 24, 48, 71):
        check_time = base_time + timedelta(hours=hours_later)
        for seed in range(10):
            draw = roller.draw_cards(
                RollDrawRequest(card_count=6),
                now=check_time,
                rng=random.Random(seed),
            )
            drawn_ids = {c.place.id for c in draw.cards}
            assert chosen_id not in drawn_ids
            assert draw.excluded_locked_count == 1

    # After 3 days + 1 minute -> lock expires automatically
    after_3_days = base_time + timedelta(days=3, minutes=1)
    draw_unlocked = roller.draw_cards(
        RollDrawRequest(card_count=6),
        now=after_3_days,
        rng=random.Random(42),
    )
    assert draw_unlocked.excluded_locked_count == 0
