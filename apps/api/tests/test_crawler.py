import json
import httpx

from app.services.crawler import (
    crawl_google_maps_can_tho,
    infer_place_type,
    parse_google_maps_html,
    parse_google_maps_tbm_json,
    search_curated_can_tho_index,
)


def test_parse_google_maps_html_cards_and_links():
    sample_html = """
    <html>
      <body>
        <div data-place-card="1">
          <h3 data-place-name>Bún Bò Huế Huỳnh Châu</h3>
          <span data-place-address>166 Phan Đình Phùng, Ninh Kiều, Cần Thơ</span>
          <span data-place-rating>4,7</span>
          <span data-place-price>40.000đ</span>
        </div>
        <a href="https://www.google.com/maps/place/Nem+Nuong+Hai+Van/@10.0341,105.7821,17z" aria-label="Nem Nướng Hải Vân"></a>
      </body>
    </html>
    """
    places = parse_google_maps_html(
        html=sample_html,
        query="bún bò Ninh Kiều Cần Thơ",
        district="Ninh Kiều",
        city="Cần Thơ",
    )
    assert len(places) == 2
    assert places[0].name == "Bún Bò Huế Huỳnh Châu"
    assert places[0].dish_category == "Bún/Phở"
    assert places[0].rating == 4.7
    assert places[0].reference_price == 40000
    assert places[1].name == "Nem Nướng Hải Vân"
    assert places[1].latitude == 10.0341


def test_search_curated_can_tho_index_prioritizes_district_and_query():
    results = search_curated_can_tho_index(
        query="vịt nấu chao Lý Tự Trọng",
        district="Ninh Kiều",
        limit=4,
    )
    assert len(results) == 4
    assert results[0].district == "Ninh Kiều"
    assert "Vịt nấu chao" in results[0].name or "Vịt Nấu Chao" in results[0].name


def test_infer_place_type_and_search_by_place_type():
    assert infer_place_type("Ốc Đêm Bờ Kè", "") == "Quán nhậu"
    assert infer_place_type("Quán 51", "") == "Quán nhậu"
    assert infer_place_type("Cà Phê 1985", "") == "Quán nước"
    assert infer_place_type("Nhà hàng Sông Hậu", "") == "Nhà hàng"
    assert infer_place_type("Bánh mì xe đẩy", "") == "Ven đường"
    assert infer_place_type("Cơm Tấm Thu Vân", "") == "Quán ăn"
    assert infer_place_type("Bún nước lèo Sóc Trăng", "bún nước") == "Quán ăn"
    assert infer_place_type("Cơm Sườn Nướng", "cơm nướng") == "Quán ăn"
    assert infer_place_type("Bún Cá Châu Đốc Cô Tư", "") == "Quán ăn"

    water_places = search_curated_can_tho_index(
        query="Quán nước",
        district="Ninh Kiều",
        limit=3,
    )
    assert water_places[0].place_type == "Quán nước"
    assert any(
        k in water_places[0].name
        for k in ("Cà phê da beo", "The 80s", "Là Cafe", "Nhà cafe")
    )


def test_parse_google_maps_tbm_json_and_crawl_live_lau_bo_tron():
    place_node = [None] * 40
    place_node[4] = [None, None, None, None, None, None, None, 4.0, 163]
    place_node[9] = [None, None, 10.0207303, 105.7716899]
    place_node[11] = "Lẩu Bò Tròn"
    place_node[13] = ["Quán ăn nhỏ"]
    place_node[18] = "Lẩu Bò Tròn, 251/38A Đ. Trần Ngọc Quế, Ninh Kiều, Cần Thơ, Việt Nam"
    place_node[39] = "251/38A Đ. Trần Ngọc Quế, Ninh Kiều, Cần Thơ, Việt Nam"

    entry = [None] * 15
    entry[14] = place_node
    raw_tbm = ")]}'\n" + json.dumps([["lẩu bò tròn Ninh Kiều Cần Thơ", [entry]]])

    parsed = parse_google_maps_tbm_json(
        raw_text=raw_tbm,
        query="lẩu bò tròn",
        district="Cái Răng",
        city="Cần Thơ",
        limit=6,
    )
    assert len(parsed) == 1
    assert parsed[0].name == "Lẩu Bò Tròn"
    assert parsed[0].district == "Ninh Kiều"
    assert parsed[0].address == "251/38A Đ. Trần Ngọc Quế, Ninh Kiều, Cần Thơ"
    assert parsed[0].rating == 4.0
    assert parsed[0].review_count == 163
    assert parsed[0].dish_category == "Lẩu/Nướng"
    assert parsed[0].latitude == 10.0207303
    assert parsed[0].longitude == 105.7716899

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/search"
        assert request.url.params.get("tbm") == "map"
        return httpx.Response(200, text=raw_tbm)

    mock_client = httpx.Client(transport=httpx.MockTransport(handler))
    mode, crawled = crawl_google_maps_can_tho(
        query="lẩu bò tròn",
        district="Ninh Kiều",
        city="Cần Thơ",
        limit=6,
        http_client=mock_client,
    )
    assert mode == "live_google_maps"
    assert len(crawled) == 1
    assert crawled[0].name == "Lẩu Bò Tròn"

