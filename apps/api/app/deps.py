from fastapi import Request

from app.services.places import PlaceService
from app.services.roller import RollerService


def get_place_service(request: Request) -> PlaceService:
    return request.app.state.place_service


def get_roller_service(request: Request) -> RollerService:
    return request.app.state.roller_service
