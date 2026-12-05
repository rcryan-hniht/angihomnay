from fastapi import APIRouter, Depends, HTTPException

from app.deps import get_roller_service
from app.schemas import (
    RollCommitRequest,
    RollDrawRequest,
    RollDrawResponse,
    RollHistoryOut,
)
from app.services.roller import RollerService

router = APIRouter(prefix="/roll", tags=["roll"])


@router.post("/draw", response_model=RollDrawResponse)
def draw_cards(
    payload: RollDrawRequest,
    roller: RollerService = Depends(get_roller_service),
) -> RollDrawResponse:
    return roller.draw_cards(payload)


@router.post("/commit", response_model=RollHistoryOut, status_code=201)
def commit_roll(
    payload: RollCommitRequest,
    roller: RollerService = Depends(get_roller_service),
) -> RollHistoryOut:
    try:
        return roller.commit_roll(payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/history", response_model=list[RollHistoryOut])
def list_history(
    roller: RollerService = Depends(get_roller_service),
) -> list[RollHistoryOut]:
    return roller.list_history()


@router.delete("/history/{history_id}")
def unlock_early(
    history_id: str,
    roller: RollerService = Depends(get_roller_service),
) -> dict[str, bool]:
    if not roller.unlock_early(history_id):
        raise HTTPException(status_code=404, detail="Không tìm thấy bản ghi khóa")
    return {"unlocked": True}
