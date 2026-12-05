from fastapi import APIRouter, Depends

from app.deps import get_place_service
from app.schemas import CrawlGoogleMapsRequest, CrawlGoogleMapsResponse
from app.services.places import PlaceService

router = APIRouter(prefix="/crawler", tags=["crawler"])


@router.get("/presets")
def list_can_tho_presets() -> dict[str, list[str]]:
    return {
        "districts": [
            "Ninh Kiều",
            "Cái Răng",
            "Bình Thủy",
            "Phong Điền",
            "Ô Môn",
            "Thốt Nốt",
        ],
        "sample_queries": [
            "vịt nấu chao Ninh Kiều Cần Thơ",
            "bánh cống bánh xèo Cần Thơ",
            "hủ tiếu bún tôm khô Cái Răng",
            "cơm tấm sinh viên ĐH Cần Thơ",
            "lẩu mắm ốc đêm bờ kè Cần Thơ",
        ],
    }


@router.post("/google-maps", response_model=CrawlGoogleMapsResponse)
def crawl_google_maps(
    payload: CrawlGoogleMapsRequest,
    service: PlaceService = Depends(get_place_service),
) -> CrawlGoogleMapsResponse:
    return service.crawl_and_upsert(payload)
