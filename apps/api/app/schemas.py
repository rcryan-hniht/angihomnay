from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

RarityTier = Literal["common", "rare", "epic", "legendary"]
MealTime = Literal["sang", "trua", "toi", "an_vat", "dem"]


class PlaceOut(BaseModel):
    id: str
    name: str
    dish_name: str
    dish_category: str
    place_type: str = "Quán ăn"
    city: str = "Cần Thơ"
    district: str
    address: str
    latitude: float | None = None
    longitude: float | None = None
    rating: float = 4.3
    review_count: int = 50
    reference_price: int = Field(description="Giá tham khảo từ quán (VND)")
    user_price: int | None = Field(default=None, description="Giá thực tế do người dùng tự nhập (VND)")
    effective_price: int = Field(description="Giá hiển thị hiệu lực (user_price hoặc reference_price)")
    discount_percent: int = Field(default=0, ge=0, le=90)
    user_note: str = ""
    is_favorite: bool = False
    meal_times: list[MealTime] = Field(default_factory=lambda: ["trua", "toi"])
    google_maps_url: str = ""
    source: Literal["google_maps_crawler", "manual", "seed_can_tho"] = "seed_can_tho"
    rarity: RarityTier
    skin_name: str
    is_locked_3d: bool = False
    unlock_at: datetime | None = None
    updated_at: datetime


class PlaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    dish_name: str = Field(min_length=1, max_length=140)
    dish_category: str = Field(default="Món nước")
    place_type: str = "Quán ăn"
    city: str = "Cần Thơ"
    district: str = "Ninh Kiều"
    address: str = ""
    latitude: float | None = None
    longitude: float | None = None
    rating: float = Field(default=4.4, ge=1.0, le=5.0)
    review_count: int = Field(default=25, ge=0)
    reference_price: int = Field(default=35000, gt=0)
    user_price: int | None = Field(default=None, gt=0)
    discount_percent: int = Field(default=0, ge=0, le=90)
    user_note: str = ""
    is_favorite: bool = False
    meal_times: list[MealTime] = Field(default_factory=lambda: ["trua", "toi"])
    google_maps_url: str = ""


class PlaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    dish_name: str | None = Field(default=None, min_length=1, max_length=140)
    dish_category: str | None = None
    place_type: str | None = None
    district: str | None = None
    address: str | None = None
    rating: float | None = Field(default=None, ge=1.0, le=5.0)
    reference_price: int | None = Field(default=None, gt=0)
    user_price: int | None = Field(default=None, gt=0)
    discount_percent: int | None = Field(default=None, ge=0, le=90)
    meal_times: list[MealTime] | None = None
    user_note: str | None = None
    is_favorite: bool | None = None
    google_maps_url: str | None = None


class RollDrawRequest(BaseModel):
    district: str | None = None
    max_price: int | None = Field(default=None, gt=0)
    meal_time: MealTime | None = None
    dish_category: str | None = None
    place_type: str | None = None
    card_count: int = Field(default=6, ge=1, le=6)


class DrawnCard(BaseModel):
    slot: int
    place: PlaceOut
    rarity: RarityTier
    skin_name: str
    corner_glow_hex: str
    discount_badge: str
    selection_weight: float


class RollDrawResponse(BaseModel):
    cards: list[DrawnCard]
    excluded_locked_count: int
    total_eligible_pool: int
    algorithm_note: str


class RollCommitRequest(BaseModel):
    place_id: str
    spent_price: int | None = Field(default=None, gt=0)
    note: str | None = None


class RollHistoryOut(BaseModel):
    id: str
    place_id: str
    place_name: str
    dish_name: str
    dish_category: str
    district: str
    effective_price: int
    rarity: RarityTier
    committed_at: datetime
    unlock_at: datetime
    unlocked_early: bool = False
    is_active_lock: bool


class CrawlGoogleMapsRequest(BaseModel):
    query: str = Field(
        default="quán ăn ngon Ninh Kiều Cần Thơ",
        min_length=2,
        max_length=200,
    )
    district: str = "Ninh Kiều"
    city: str = "Cần Thơ"
    limit: int = Field(default=8, ge=1, le=30)


class CrawlGoogleMapsResponse(BaseModel):
    query: str
    district: str
    crawled_count: int
    inserted_count: int
    updated_count: int
    mode: Literal["live_google_maps", "can_tho_curated_index"]
    places: list[PlaceOut]
