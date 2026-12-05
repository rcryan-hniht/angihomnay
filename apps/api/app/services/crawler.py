import json
import re
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote_plus

import httpx
from bs4 import BeautifulSoup

CAN_THO_DISTRICT_COORDS: dict[str, tuple[float, float]] = {
    "Ninh Kiều": (10.0336, 105.7815),
    "Cái Răng": (10.0029, 105.7514),
    "Bình Thủy": (10.0625, 105.7419),
    "Phong Điền": (9.9922, 105.6672),
    "Ô Môn": (10.1156, 105.6258),
    "Thốt Nốt": (10.2708, 105.5356),
}


@dataclass
class CrawledPlaceData:
    name: str
    dish_name: str
    dish_category: str
    city: str
    district: str
    address: str
    latitude: float | None
    longitude: float | None
    rating: float
    review_count: int
    reference_price: int
    discount_percent: int
    meal_times: list[str]
    google_maps_url: str
    place_type: str = "Quán ăn"
    source: str = "google_maps_crawler"


CAN_THO_PLACES_DATASET: list[dict[str, Any]] = [
    {
        "name": "Vịt nấu chao Thành Giao",
        "dish_name": "Vịt nấu chao & mì sợi",
        "dish_category": "Lẩu/Nướng",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Hẻm 1 Lý Tự Trọng, P. An Phú, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0364,
        "longitude": 105.7812,
        "rating": 4.8,
        "review_count": 1420,
        "reference_price": 85000,
        "discount_percent": 15,
        "meal_times": ["trua", "toi"],
        "user_note": "Chao thơm, giá ổn cho 2 người",
        "is_favorite": True,
    },
    {
        "name": "Cà ri vịt Thanh Hiền",
        "dish_name": "Cà ri vịt chấm bánh mì & bún",
        "dish_category": "Món nước",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Ninh Kiều, Cần Thơ",
        "latitude": 10.0338,
        "longitude": 105.7765,
        "rating": 4.5,
        "review_count": 210,
        "reference_price": 65000,
        "discount_percent": 10,
        "meal_times": ["trua", "toi"],
        "user_note": "Nước cà ri béo thơm, thịt vịt mềm",
        "is_favorite": False,
    },
    {
        "name": "Bún mắm 178",
        "dish_name": "Bún mắm miền Tây thập cẩm",
        "dish_category": "Bún/Phở",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "178 Đường 3/2, P. Hưng Lợi, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0252,
        "longitude": 105.7681,
        "rating": 4.5,
        "review_count": 320,
        "reference_price": 45000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "toi"],
        "user_note": "Đậm vị mắm miền Tây, topping heo quay mực tôm đầy đặn",
        "is_favorite": False,
    },
    {
        "name": "Nhà của Đậu",
        "dish_name": "Bún đậu mắm tôm thập cẩm (đậu hũ, thịt luộc, chả cốm, nem rán)",
        "dish_category": "Bún/Phở",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "66 Trần Hoàng Na, P. An Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0258,
        "longitude": 105.7586,
        "rating": 4.6,
        "review_count": 420,
        "reference_price": 55000,
        "discount_percent": 10,
        "meal_times": ["trua", "toi"],
        "user_note": "Mai test",
        "is_favorite": False,
    },
    {
        "name": "Hủ tiếu Dì tư",
        "dish_name": "Hủ tiếu, mì tươi khô xí quách & mì trộn",
        "dish_category": "Bún/Phở",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "10 Hẻm 4 Mậu Thân, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0314,
        "longitude": 105.7726,
        "rating": 4.6,
        "review_count": 640,
        "reference_price": 35000,
        "discount_percent": 10,
        "meal_times": ["sang", "trua", "toi"],
        "user_note": "Sợi hủ tiếu mới ra lò dai mềm, có pizza hủ tiếu chiên giòn",
        "is_favorite": False,
    },
    {
        "name": "Lẩu bò Tròn",
        "dish_name": "Lẩu bò thập cẩm",
        "dish_category": "Lẩu/Nướng",
        "place_type": "Quán nhậu",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "251/38A Đ. Trần Ngọc Quế, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0207,
        "longitude": 105.7717,
        "rating": 4.4,
        "review_count": 163,
        "reference_price": 120000,
        "discount_percent": 0,
        "meal_times": ["toi", "dem"],
        "user_note": "Nước lẩu ngọt thanh, bò viên gân mềm",
        "is_favorite": False,
    },
    {
        "name": "Cơm gà Huỳnh Nhựt",
        "dish_name": "Cơm gà xối mỡ & cơm gà mắm tỏi",
        "dish_category": "Cơm",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "87A Mạc Thiên Tích, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0298,
        "longitude": 105.7745,
        "rating": 4.6,
        "review_count": 860,
        "reference_price": 35000,
        "discount_percent": 10,
        "meal_times": ["sang", "trua", "toi"],
        "user_note": "Rẻ và đỉnh",
        "is_favorite": True,
    },
    {
        "name": "Cà phê da beo",
        "dish_name": "Cà phê vợt & bánh mì chấm sữa",
        "dish_category": "Bánh/Ăn vặt",
        "place_type": "Quán nước",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "19 Đ. Hải Thượng Lãn Ông, P. Tân An, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0303,
        "longitude": 105.7868,
        "rating": 4.5,
        "review_count": 140,
        "reference_price": 25000,
        "discount_percent": 0,
        "meal_times": ["sang", "trua", "an_vat", "toi"],
        "user_note": "Cà phê vợt thơm, bánh mì chấm sữa đặc hoài cổ",
        "is_favorite": False,
    },
    {
        "name": "Phở Quỳnh Giao",
        "dish_name": "Phở & bún bò nạm gân",
        "dish_category": "Bún/Phở",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Ninh Kiều, Cần Thơ",
        "latitude": 10.0342,
        "longitude": 105.7798,
        "rating": 4.6,
        "review_count": 320,
        "reference_price": 40000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "toi"],
        "user_note": "Ngon, giá hợp lý, 9.5 do không có tỏi ngâm",
        "is_favorite": False,
    },
    {
        "name": "Cơm tấm Thu Vân",
        "dish_name": "Cơm tấm sườn bì chả trứng ốp la",
        "dish_category": "Cơm",
        "place_type": "Quán ăn",
        "city": "Cần Thơ",
        "district": "Cái Răng",
        "address": "456 Nguyễn Trãi, P. Lê Bình, Q. Cái Răng, Cần Thơ",
        "latitude": 10.0029,
        "longitude": 105.7514,
        "rating": 4.5,
        "review_count": 340,
        "reference_price": 30000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua"],
        "user_note": "Ngon, giá hợp lý",
        "is_favorite": False,
    },
    {
        "name": "Bò Nhúng Giấm Ngọc Phát",
        "dish_name": "Bò nhúng giấm & bò xào bơ nấm kim châm",
        "dish_category": "Lẩu/Nướng",
        "place_type": "Quán nhậu",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "17 Đ. Trần Hoàng Na, P. Hưng Lợi, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0130,
        "longitude": 105.7634,
        "rating": 4.7,
        "review_count": 1199,
        "reference_price": 120000,
        "discount_percent": 0,
        "meal_times": ["toi", "dem"],
        "user_note": "Ít món, bò hoặc mực + bò xào bơ nấm kim chấm, mắc hơn quán khác, ngon",
        "is_favorite": False,
    },
    {
        "name": "Cơm tấm 504 (3/2)",
        "dish_name": "Cơm tấm sườn bì chả trứng ốp la",
        "dish_category": "Cơm",
        "place_type": "Ven đường",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Đường 3/2, P. Hưng Lợi, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0241,
        "longitude": 105.7669,
        "rating": 4.4,
        "review_count": 520,
        "reference_price": 35000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "toi"],
        "user_note": "Giá sinh viên, ngon nhưng không biết đảm bảo vệ sinh không",
        "is_favorite": False,
    },
    {
        "name": "Lẩu Dê Đệ Nhất",
        "dish_name": "Lẩu dê khoai môn & vú dê nướng chao",
        "dish_category": "Lẩu/Nướng",
        "place_type": "Nhà hàng",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "148 Đường 3/2, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0190,
        "longitude": 105.7623,
        "rating": 4.5,
        "review_count": 223,
        "reference_price": 130000,
        "discount_percent": 10,
        "meal_times": ["trua", "toi", "dem"],
        "user_note": "Thịt dê tươi mềm, lẩu khoai môn đậm đà",
        "is_favorite": False,
    },
    {
        "name": "Quán 51",
        "dish_name": "Trứng non xào ngồng tỏi sốt mắm",
        "dish_category": "Lẩu/Nướng",
        "place_type": "Quán nhậu",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "10A2/1 Hẻm 51 Đường 3/2, P. An Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0291,
        "longitude": 105.7689,
        "rating": 4.5,
        "review_count": 480,
        "reference_price": 120000,
        "discount_percent": 10,
        "meal_times": ["toi", "dem"],
        "user_note": "Quán lâu đời, p/p , giá mắc nhưng đồ nhiều, ngon",
        "is_favorite": False,
    },
    {
        "name": "The 80s icafe (Trần Hoàng Na)",
        "dish_name": "Cà phê & trà trái cây học bài 24h",
        "dish_category": "Món nước",
        "place_type": "Quán nước",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Đường Trần Hoàng Na, P. Hưng Lợi, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0228,
        "longitude": 105.7604,
        "rating": 4.5,
        "review_count": 440,
        "reference_price": 35000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "an_vat", "toi", "dem"],
        "user_note": "Không gian rộng rãi, ổ cắm nhiều hợp học bài và chạy deadline",
        "is_favorite": False,
    },
    {
        "name": "Là Cafe Premium (3/2)",
        "dish_name": "Cà phê pha máy & trà sữa đặc biệt",
        "dish_category": "Món nước",
        "place_type": "Quán nước",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "Hẻm 51 Đường 3/2, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0244,
        "longitude": 105.7671,
        "rating": 4.5,
        "review_count": 120,
        "reference_price": 39000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "an_vat", "toi"],
        "user_note": "Không gian thoáng mát khu Búng Xáng đường 3/2",
        "is_favorite": False,
    },
    {
        "name": "Nhà cafe - Study space (3/2)",
        "dish_name": "Trà trái cây & cà phê học nhóm",
        "dish_category": "Món nước",
        "place_type": "Quán nước",
        "city": "Cần Thơ",
        "district": "Ninh Kiều",
        "address": "54A Đường 3/2, P. Xuân Khánh, Q. Ninh Kiều, Cần Thơ",
        "latitude": 10.0236,
        "longitude": 105.7663,
        "rating": 4.5,
        "review_count": 132,
        "reference_price": 35000,
        "discount_percent": 5,
        "meal_times": ["sang", "trua", "an_vat", "toi"],
        "user_note": "Yên tĩnh, bàn rộng chuyên học bài và làm việc trên đường 3/2",
        "is_favorite": False,
    },
]


def infer_category_and_dish(title: str, query: str) -> tuple[str, str]:
    combined = f"{title} {query}".lower()
    if any(k in combined for k in ("bún", "phở", "hủ tiếu", "mì")):
        return title, "Bún/Phở"
    if any(k in combined for k in ("cơm", "xôi")):
        return title, "Cơm"
    if any(k in combined for k in ("lẩu", "nướng", "ốc", "vịt")):
        return title, "Lẩu/Nướng"
    if any(k in combined for k in ("bánh", "chè", "ăn vặt", "trà sữa")):
        return title, "Bánh/Ăn vặt"
    if any(k in combined for k in ("nem", "cuốn", "bánh xèo")):
        return title, "Đặc sản cuốn"
    return title, "Món nước"


def _contains_keyword(text: str, keywords: tuple[str, ...]) -> bool:
    return any(
        re.search(rf"(?<![0-9a-zA-ZÀ-ỹ]){re.escape(k)}(?![0-9a-zA-ZÀ-ỹ])", text)
        is not None
        for k in keywords
    )


def _match_place_type(text: str) -> str | None:
    if _contains_keyword(text, ("nhà hàng",)):
        return "Nhà hàng"
    if _contains_keyword(
        text, ("quán nhậu", "nhậu", "bia", "ốc", "nhúng giấm", "lẩu", "quán 51")
    ):
        return "Quán nhậu"
    if _contains_keyword(
        text,
        (
            "cà phê",
            "cafe",
            "trà sữa",
            "trà chanh",
            "nước mía",
            "nước ép",
            "sinh tố",
            "quán nước",
        ),
    ):
        return "Quán nước"
    if _contains_keyword(text, ("bánh mì", "vỉa hè", "xe đẩy", "ven đường")):
        return "Ven đường"
    return None


def infer_place_type(title: str, query: str) -> str:
    return (
        _match_place_type(title.lower())
        or _match_place_type(query.lower())
        or "Quán ăn"
    )


def parse_google_maps_html(
    html: str,
    query: str,
    district: str = "Ninh Kiều",
    city: str = "Cần Thơ",
    limit: int = 8,
) -> list[CrawledPlaceData]:
    """Parse Google Maps search HTML / embedded place blocks into structured places."""
    soup = BeautifulSoup(html, "html.parser")
    results: list[CrawledPlaceData] = []
    seen_names: set[str] = set()

    # 1. Structured place cards (used in HTML pages or test fixtures)
    for card in soup.select("[data-place-card], .gmap-place-card, article"):
        name_el = card.select_one("[data-place-name], .place-name, h3, h2")
        if not name_el:
            continue
        name = name_el.get_text(strip=True)
        if not name or name.lower() in seen_names:
            continue
        seen_names.add(name.lower())

        addr_el = card.select_one("[data-place-address], .place-address, .address")
        address = addr_el.get_text(strip=True) if addr_el else f"{district}, {city}"

        rating_text = ""
        rating_el = card.select_one("[data-place-rating], .place-rating")
        if rating_el:
            rating_text = rating_el.get_text(strip=True)
        rating_match = re.search(r"([345][.,]\d)", rating_text or card.get_text())
        rating = float(rating_match.group(1).replace(",", ".")) if rating_match else 4.4

        price_el = card.select_one("[data-place-price], .place-price")
        price_val = 40000
        if price_el:
            digits = re.sub(r"[^\d]", "", price_el.get_text())
            if digits:
                price_val = max(15000, int(digits))

        dish_name, dish_category = infer_category_and_dish(name, query)
        results.append(
            CrawledPlaceData(
                name=name,
                dish_name=dish_name,
                dish_category=dish_category,
                city=city,
                district=district,
                address=address,
                latitude=10.0336,
                longitude=105.7815,
                rating=round(min(5.0, max(3.5, rating)), 1),
                review_count=120,
                reference_price=price_val,
                discount_percent=10 if rating >= 4.5 else 0,
                meal_times=["trua", "toi"],
                google_maps_url=f"https://www.google.com/maps/search/?api=1&query={quote_plus(f'{name} {district} {city}')}",
                place_type=infer_place_type(name, query),
            )
        )
        if len(results) >= limit:
            return results

    # 2. Parse embedded Google Maps APP_INITIALIZATION_STATE / aria-label anchors
    for link in soup.find_all("a", href=True):
        href = str(link["href"])
        if "/maps/place/" not in href:
            continue
        raw_label = link.get("aria-label") or link.get_text(strip=True)
        name = str(raw_label).strip()
        if not name or len(name) < 3 or name.lower() in seen_names:
            continue
        seen_names.add(name.lower())

        coord_match = re.search(r"@(-?\d+\.\d+),(-?\d+\.\d+)", href)
        lat = float(coord_match.group(1)) if coord_match else 10.0336
        lng = float(coord_match.group(2)) if coord_match else 105.7815
        dish_name, dish_category = infer_category_and_dish(name, query)

        results.append(
            CrawledPlaceData(
                name=name[:140],
                dish_name=dish_name[:140],
                dish_category=dish_category,
                city=city,
                district=district,
                address=f"{district}, {city}",
                latitude=lat,
                longitude=lng,
                rating=4.5,
                review_count=95,
                reference_price=45000,
                discount_percent=10,
                meal_times=["trua", "toi"],
                google_maps_url=href
                if href.startswith("http")
                else f"https://www.google.com{href}",
                place_type=infer_place_type(name, query),
            )
        )
        if len(results) >= limit:
            break

    return results


def search_curated_can_tho_index(
    query: str,
    district: str = "Ninh Kiều",
    city: str = "Cần Thơ",
    limit: int = 8,
) -> list[CrawledPlaceData]:
    """Filter or synthesize Cần Thơ places matching the user's Google Maps query & district."""
    tokens = [
        tok
        for tok in re.findall(r"[0-9a-zA-ZÀ-ỹ]+", query.lower())
        if tok not in {"quán", "ăn", "ngon", "cần", "thơ", "tại", "ở"}
    ]

    q_norm = query.strip().lower()
    scored: list[tuple[int, dict[str, Any]]] = []
    for item in CAN_THO_PLACES_DATASET:
        place_type = item.get("place_type", "Quán ăn")
        haystack = f"{item['name']} {item['dish_name']} {item['dish_category']} {place_type} {item['district']} {item['address']}".lower()
        score = sum(3 for tok in tokens if tok in haystack)
        if q_norm and (q_norm in item["name"].lower() or q_norm == place_type.lower()):
            score += 6
        if district and item["district"].lower() == district.lower():
            score += 2
        scored.append((score, item))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    matched: list[CrawledPlaceData] = []
    for _score, item in scored[:limit]:
        raw_query = f"{item['name']} {item['address']}"
        q_url = (
            f"https://www.google.com/maps/search/?api=1&query={quote_plus(raw_query)}"
        )
        matched.append(
            CrawledPlaceData(
                name=item["name"],
                dish_name=item["dish_name"],
                dish_category=item["dish_category"],
                city=city,
                district=item["district"],
                address=item["address"],
                latitude=item.get("latitude"),
                longitude=item.get("longitude"),
                rating=float(item["rating"]),
                review_count=int(item["review_count"]),
                reference_price=int(item["reference_price"]),
                discount_percent=int(item.get("discount_percent", 0)),
                meal_times=list(item.get("meal_times", ["trua", "toi"])),
                google_maps_url=q_url,
                place_type=item.get("place_type", "Quán ăn"),
            )
        )
    return matched


def _detect_can_tho_district(address: str, fallback: str) -> str:
    lowered = address.lower()
    for d_name in CAN_THO_DISTRICT_COORDS:
        if d_name.lower() in lowered:
            return d_name
    return fallback or "Ninh Kiều"


def _estimate_reference_price(title: str, query: str, dish_category: str) -> int:
    combined = f"{title} {query}".lower()
    if any(k in combined for k in ("lẩu", "nhúng giấm", "nướng", "hải sản", "nhà hàng")):
        return 120000
    if any(k in combined for k in ("bánh mì", "xôi", "chè", "cà phê", "trà")):
        return 30000
    if dish_category == "Lẩu/Nướng":
        return 110000
    return 45000


def _collect_tbm_place_nodes(node: Any, out: list[list[Any]]) -> None:
    if not isinstance(node, list):
        return
    if (
        len(node) > 14
        and isinstance(node[11], str)
        and node[11].strip()
        and isinstance(node[9], list)
        and len(node[9]) >= 4
        and isinstance(node[9][2], (int, float))
        and isinstance(node[9][3], (int, float))
    ):
        out.append(node)
        return
    for child in node:
        if isinstance(child, list):
            _collect_tbm_place_nodes(child, out)


def parse_google_maps_tbm_json(
    raw_text: str,
    query: str,
    district: str = "Ninh Kiều",
    city: str = "Cần Thơ",
    limit: int = 8,
) -> list[CrawledPlaceData]:
    """Parse Google Maps /search?tbm=map JSON stream into structured places."""
    cleaned = raw_text.lstrip()
    if cleaned.startswith(")]}'"):
        cleaned = cleaned[4:].lstrip()
    if not cleaned:
        return []

    try:
        payload = json.loads(cleaned)
    except Exception:
        return []

    place_nodes: list[list[Any]] = []
    if (
        isinstance(payload, list)
        and len(payload) > 0
        and isinstance(payload[0], list)
        and len(payload[0]) > 1
        and isinstance(payload[0][1], list)
    ):
        for entry in payload[0][1]:
            if (
                isinstance(entry, list)
                and len(entry) > 14
                and isinstance(entry[14], list)
            ):
                _collect_tbm_place_nodes(entry[14], place_nodes)

    if not place_nodes:
        _collect_tbm_place_nodes(payload, place_nodes)

    results: list[CrawledPlaceData] = []
    seen_names: set[str] = set()

    for p in place_nodes:
        name = str(p[11]).strip()
        if not name or name.lower() in seen_names:
            continue
        seen_names.add(name.lower())

        cats: list[str] = []
        if len(p) > 13 and isinstance(p[13], list):
            cats = [str(c).strip() for c in p[13] if isinstance(c, str) and c.strip()]

        raw_addr = ""
        if len(p) > 39 and isinstance(p[39], str) and p[39].strip():
            raw_addr = p[39].strip()
        elif len(p) > 18 and isinstance(p[18], str) and p[18].strip():
            raw_addr = p[18].strip()
            prefix = f"{name},"
            if raw_addr.lower().startswith(prefix.lower()):
                raw_addr = raw_addr[len(prefix) :].strip()

        address = re.sub(r",\s*Việt Nam\s*$", "", raw_addr, flags=re.IGNORECASE).strip()
        if not address:
            address = f"{district}, {city}"

        resolved_district = _detect_can_tho_district(address, district)
        lat = float(p[9][2])
        lng = float(p[9][3])

        rating = 4.3
        review_count = 25
        rating_block = p[4] if len(p) > 4 and isinstance(p[4], list) else None
        if rating_block:
            if len(rating_block) > 7 and isinstance(rating_block[7], (int, float)):
                rating = round(min(5.0, max(1.0, float(rating_block[7]))), 1)
            if len(rating_block) > 8 and isinstance(rating_block[8], (int, float)):
                review_count = max(0, int(rating_block[8]))

        context_query = f"{query} {' '.join(cats)}".strip()
        dish_name, dish_category = infer_category_and_dish(name, context_query)
        ref_price = _estimate_reference_price(name, context_query, dish_category)
        maps_url = (
            f"https://www.google.com/maps/search/?api=1&query="
            f"{quote_plus(f'{name} {address}')}"
        )

        results.append(
            CrawledPlaceData(
                name=name[:160],
                dish_name=dish_name[:140],
                dish_category=dish_category,
                city=city,
                district=resolved_district,
                address=address,
                latitude=lat,
                longitude=lng,
                rating=rating,
                review_count=review_count,
                reference_price=ref_price,
                discount_percent=10 if rating >= 4.5 else 0,
                meal_times=["trua", "toi"],
                google_maps_url=maps_url,
                place_type=infer_place_type(name, context_query),
            )
        )
        if len(results) >= limit:
            break

    return results


def crawl_google_maps_can_tho(
    query: str,
    district: str = "Ninh Kiều",
    city: str = "Cần Thơ",
    limit: int = 8,
    http_client: httpx.Client | None = None,
) -> tuple[str, list[CrawledPlaceData]]:
    """Query live Google Maps place data for Cần Thơ; fall back to curated Cần Thơ index only when offline."""
    q_lower = query.lower()
    query_parts = [query.strip()]
    if district and district.lower() not in q_lower:
        query_parts.append(district)
    if city and city.lower() not in q_lower:
        query_parts.append(city)
    full_query = " ".join(part for part in query_parts if part)

    lat, lng = CAN_THO_DISTRICT_COORDS.get(district, (10.0336, 105.7815))
    pb = (
        f"!4m12!1m3!1d31430.0!2d{lng}!3d{lat}"
        "!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!7i20!10b1"
    )
    tbm_url = (
        f"https://www.google.com/search?tbm=map&authuser=0&hl=vi&gl=vn"
        f"&pb={pb}&q={quote_plus(full_query)}"
    )
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8",
    }

    try:
        if http_client is not None:
            response = http_client.get(tbm_url, headers=headers, timeout=8.0)
        else:
            with httpx.Client(follow_redirects=True, timeout=8.0) as client:
                response = client.get(tbm_url, headers=headers)

        if response.status_code == 200 and response.text:
            parsed_json = parse_google_maps_tbm_json(
                raw_text=response.text,
                query=query,
                district=district,
                city=city,
                limit=limit,
            )
            if parsed_json:
                return "live_google_maps", parsed_json

            parsed_html = parse_google_maps_html(
                html=response.text,
                query=query,
                district=district,
                city=city,
                limit=limit,
            )
            if parsed_html:
                return "live_google_maps", parsed_html
    except Exception:
        pass

    return "can_tho_curated_index", search_curated_can_tho_index(
        query=query,
        district=district,
        city=city,
        limit=limit,
    )
