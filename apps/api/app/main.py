from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import BlobBackedMongoStore, MongoStore, create_mongo_store
from app.routers import crawler, health, places, roll
from app.services.places import PlaceService
from app.services.roller import RollerService


def create_app(
    store: MongoStore | None = None,
    seed_defaults: bool = True,
) -> FastAPI:
    app = FastAPI(
        title="AnGiHomNay API",
        description="Roll random món ăn + giá, Google Maps Crawler Cần Thơ & 3-Day Non-Repeat Engine",
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=r"https://.*\.vercel\.app",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    active_store = store or create_mongo_store(
        settings.mongodb_uri, settings.mongodb_db
    )
    place_service = PlaceService(
        store=active_store,
        cooldown_days=settings.cooldown_days,
    )
    if seed_defaults:
        inserted = place_service.seed_can_tho_defaults_if_empty()
        if isinstance(active_store, BlobBackedMongoStore) and (
            inserted > 0 or not active_store.has_remote_snapshot
        ):
            active_store.save_snapshot()

    roller_service = RollerService(
        store=active_store,
        place_service=place_service,
        cooldown_days=settings.cooldown_days,
    )

    app.state.place_service = place_service
    app.state.roller_service = roller_service

    @app.middleware("http")
    async def strip_api_prefix_and_sync_store(request: Request, call_next):  # type: ignore[no-untyped-def]
        path = request.scope.get("path", "")
        if path == "/api":
            request.scope["path"] = "/"
        elif path.startswith("/api/"):
            request.scope["path"] = path[4:]

        effective_path = request.scope.get("path", "")
        if isinstance(active_store, BlobBackedMongoStore) and effective_path != "/health":
            active_store.sync_from_remote()

        response = await call_next(request)

        is_mutating = (
            request.method in ("POST", "PATCH", "PUT", "DELETE")
            and effective_path != "/roll/draw"
            and response.status_code < 400
        )
        if isinstance(active_store, BlobBackedMongoStore) and is_mutating:
            active_store.save_snapshot()

        return response

    app.include_router(health.router)
    app.include_router(places.router)
    app.include_router(roll.router)
    app.include_router(crawler.router)
    return app


if __name__ != "__main__":
    try:
        app = create_app()
    except Exception:
        app = None  # type: ignore[assignment]
