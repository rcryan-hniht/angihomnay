import random
import uuid
from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Any

from app.db import MongoStore
from app.schemas import (
    DrawnCard,
    PlaceOut,
    RollCommitRequest,
    RollDrawRequest,
    RollDrawResponse,
    RollHistoryOut,
)
from app.services.places import PlaceService
from app.services.rarity import RARITY_CONFIG, format_discount_badge


class RollerService:
    """
    3-Day Non-Repeat Gacha Roll Engine:
    1. Hard 72-Hour Exclusion Window: Any place committed within the last 3 days
       (unlock_at > now and not unlocked_early) is strictly excluded.
    2. Category Diversity Exponential Decay: Categories eaten in the last 3 days
       receive weight multiplier 0.35 ** count so consecutive meals diversify.
    3. Efraimidis-Spirakis Weighted Reservoir Sampling without Replacement (k=6):
       Draws 6 distinct cards weighted by rating, favorite flag, and discount deal.
    """

    CATEGORY_DECAY_BASE = 0.35

    def __init__(
        self,
        store: MongoStore,
        place_service: PlaceService,
        cooldown_days: int = 3,
    ) -> None:
        self.store = store
        self.place_service = place_service
        self.cooldown_days = cooldown_days

    def _get_recent_lock_state(
        self, now: datetime
    ) -> tuple[dict[str, datetime], Counter[str]]:
        rows = list(
            self.store.roll_history.find(
                {
                    "unlocked_early": False,
                    "unlock_at": {"$gt": now},
                }
            )
        )
        locked_places: dict[str, datetime] = {}
        category_counts: Counter[str] = Counter()

        for row in rows:
            pid = str(row["place_id"])
            unlock_at = row["unlock_at"]
            if unlock_at.tzinfo is None:
                unlock_at = unlock_at.replace(tzinfo=UTC)
            locked_places[pid] = unlock_at
            cat = str(row.get("dish_category", ""))
            if cat:
                category_counts[cat] += 1

        return locked_places, category_counts

    def compute_candidate_weight(
        self,
        place: PlaceOut,
        recent_category_counts: Counter[str],
    ) -> float:
        cat_count = recent_category_counts.get(place.dish_category, 0)
        cat_decay = self.CATEGORY_DECAY_BASE ** cat_count
        rating_boost = 0.3 * max(0.0, place.rating - 3.5)
        fav_boost = 0.45 if place.is_favorite else 0.0
        deal_boost = 0.25 * (place.discount_percent / 40.0)
        base_score = 1.0 + rating_boost + fav_boost + deal_boost
        return round(max(0.05, cat_decay * base_score), 4)

    def draw_cards(
        self,
        req: RollDrawRequest,
        now: datetime | None = None,
        rng: random.Random | None = None,
    ) -> RollDrawResponse:
        current = now or datetime.now(UTC)
        rand = rng or random.Random()

        locked_places, recent_categories = self._get_recent_lock_state(current)
        all_places = self.place_service.list_places(
            district=req.district,
            dish_category=req.dish_category,
            max_price=req.max_price,
            place_type=req.place_type,
        )
        if req.meal_time:
            all_places = [
                p for p in all_places if req.meal_time in p.meal_times
            ]

        excluded_count = sum(1 for p in all_places if p.id in locked_places)
        eligible = [p for p in all_places if p.id not in locked_places]

        # Efraimidis-Spirakis weighted sampling without replacement
        keyed_candidates: list[tuple[float, float, PlaceOut]] = []
        for place in eligible:
            weight = self.compute_candidate_weight(place, recent_categories)
            u = max(1e-9, min(1.0 - 1e-9, rand.random()))
            reservoir_key = u ** (1.0 / weight)
            keyed_candidates.append((reservoir_key, weight, place))

        keyed_candidates.sort(key=lambda item: item[0], reverse=True)
        chosen = keyed_candidates[: req.card_count]

        cards: list[DrawnCard] = []
        for idx, (_key, weight, place) in enumerate(chosen, start=1):
            cfg = RARITY_CONFIG[place.rarity]
            cards.append(
                DrawnCard(
                    slot=idx,
                    place=place,
                    rarity=place.rarity,
                    skin_name=place.skin_name,
                    corner_glow_hex=cfg["corner_glow_hex"],
                    discount_badge=format_discount_badge(
                        place.discount_percent, place.effective_price
                    ),
                    selection_weight=weight,
                )
            )

        return RollDrawResponse(
            cards=cards,
            excluded_locked_count=excluded_count,
            total_eligible_pool=len(eligible),
            algorithm_note=(
                f"Efraimidis-Spirakis Weighted Sampling + Cooldown {self.cooldown_days} ngày "
                f"(đã loại {excluded_count} quán đang khóa, giảm trọng số nhóm món vừa ăn 0.35^k)"
            ),
        )

    def commit_roll(
        self,
        payload: RollCommitRequest,
        now: datetime | None = None,
    ) -> RollHistoryOut:
        current = now or datetime.now(UTC)
        row = self.store.places.find_one({"_id": payload.place_id})
        if not row:
            raise LookupError("Không tìm thấy quán ăn để chốt")

        updates: dict[str, Any] = {}
        if payload.spent_price is not None:
            updates["user_price"] = payload.spent_price
        if payload.note is not None and payload.note.strip():
            updates["user_note"] = payload.note.strip()
        if updates:
            updates["updated_at"] = current
            self.store.places.update_one(
                {"_id": payload.place_id}, {"$set": updates}
            )
            row = self.store.places.find_one({"_id": payload.place_id}) or row

        place_out = self.place_service.to_place_out(row)
        unlock_at = current + timedelta(days=self.cooldown_days)
        hist_id = str(uuid.uuid4())

        record = {
            "_id": hist_id,
            "place_id": place_out.id,
            "place_name": place_out.name,
            "dish_name": place_out.dish_name,
            "dish_category": place_out.dish_category,
            "district": place_out.district,
            "effective_price": place_out.effective_price,
            "rarity": place_out.rarity,
            "committed_at": current,
            "unlock_at": unlock_at,
            "unlocked_early": False,
        }
        self.store.roll_history.insert_one(record)
        return self._to_history_out(record, current)

    def list_history(self, now: datetime | None = None) -> list[RollHistoryOut]:
        current = now or datetime.now(UTC)
        rows = list(
            self.store.roll_history.find({}).sort("committed_at", -1).limit(40)
        )
        return [self._to_history_out(r, current) for r in rows]

    def unlock_early(self, history_id: str) -> bool:
        res = self.store.roll_history.update_one(
            {"_id": history_id},
            {"$set": {"unlocked_early": True}},
        )
        return res.matched_count > 0

    @staticmethod
    def _to_history_out(row: dict[str, Any], now: datetime) -> RollHistoryOut:
        unlock_at = row["unlock_at"]
        if unlock_at.tzinfo is None:
            unlock_at = unlock_at.replace(tzinfo=UTC)
        committed_at = row["committed_at"]
        if committed_at.tzinfo is None:
            committed_at = committed_at.replace(tzinfo=UTC)
        unlocked_early = bool(row.get("unlocked_early", False))
        is_active = (not unlocked_early) and (unlock_at > now)

        return RollHistoryOut(
            id=str(row["_id"]),
            place_id=str(row["place_id"]),
            place_name=str(row["place_name"]),
            dish_name=str(row["dish_name"]),
            dish_category=str(row.get("dish_category", "Món nước")),
            district=str(row.get("district", "Ninh Kiều")),
            effective_price=int(row.get("effective_price", 35000)),
            rarity=row.get("rarity", "common"),
            committed_at=committed_at,
            unlock_at=unlock_at,
            unlocked_early=unlocked_early,
            is_active_lock=is_active,
        )
