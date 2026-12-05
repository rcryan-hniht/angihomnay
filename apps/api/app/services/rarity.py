from app.schemas import RarityTier

RARITY_CONFIG: dict[RarityTier, dict[str, str]] = {
    "legendary": {
        "skin_name": "Huyền Thoại Bến Ninh Kiều · Gold Foil",
        "corner_glow_hex": "#F59E0B",
    },
    "epic": {
        "skin_name": "Đặc Sản Chợ Đêm · Cyber Amethyst",
        "corner_glow_hex": "#A855F7",
    },
    "rare": {
        "skin_name": "Quán Ngon Cần Thơ · Neon Aqua",
        "corner_glow_hex": "#38BDF8",
    },
    "common": {
        "skin_name": "Bình Dân Mỗi Ngày · Jade Street",
        "corner_glow_hex": "#34D399",
    },
}


def compute_rarity(
    rating: float,
    is_favorite: bool,
    discount_percent: int,
    reference_price: int,
    user_price: int | None,
) -> tuple[RarityTier, str, str, int]:
    """Compute rarity tier, skin name, corner glow color, and effective discount %."""
    effective_discount = discount_percent
    if user_price is not None and reference_price > user_price:
        computed_saving = round(((reference_price - user_price) / reference_price) * 100)
        effective_discount = max(effective_discount, min(90, computed_saving))

    if is_favorite or rating >= 4.8 or effective_discount >= 25:
        tier: RarityTier = "legendary"
    elif rating >= 4.5 or effective_discount >= 15:
        tier = "epic"
    elif rating >= 4.2 or effective_discount >= 8:
        tier = "rare"
    else:
        tier = "common"

    cfg = RARITY_CONFIG[tier]
    return tier, cfg["skin_name"], cfg["corner_glow_hex"], effective_discount


def format_discount_badge(discount_percent: int, effective_price: int) -> str:
    if discount_percent >= 20:
        return f"SIÊU DEAL -{discount_percent}%"
    if discount_percent > 0:
        return f"GIẢM -{discount_percent}%"
    if effective_price <= 35000:
        return "GIÁ SINH VIÊN"
    return "ĐÚNG GIÁ QUÁN"
