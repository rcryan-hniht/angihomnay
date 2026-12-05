from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import get_place_service
from app.schemas import PlaceCreate, PlaceOut, PlaceUpdate
from app.services.places import PlaceService

router = APIRouter(prefix="/places", tags=["places"])


@router.get("", response_model=list[PlaceOut])
def list_places(
    district: str | None = Query(default=None),
    dish_category: str | None = Query(default=None),
    max_price: int | None = Query(default=None, gt=0),
    place_type: str | None = Query(default=None),
    service: PlaceService = Depends(get_place_service),
) -> list[PlaceOut]:
    return service.list_places(
        district=district,
        dish_category=dish_category,
        max_price=max_price,
        place_type=place_type,
    )


@router.post("", response_model=PlaceOut, status_code=201)
def create_place(
    payload: PlaceCreate,
    service: PlaceService = Depends(get_place_service),
) -> PlaceOut:
    return service.create_place(payload)


@router.patch("/{place_id}", response_model=PlaceOut)
def update_place(
    place_id: str,
    payload: PlaceUpdate,
    service: PlaceService = Depends(get_place_service),
) -> PlaceOut:
    updated = service.update_place(place_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Không tìm thấy quán ăn")
    return updated


@router.delete("/{place_id}")
def delete_place(
    place_id: str,
    service: PlaceService = Depends(get_place_service),
) -> dict[str, bool]:
    if not service.delete_place(place_id):
        raise HTTPException(status_code=404, detail="Không tìm thấy quán ăn")
    return {"deleted": True}
