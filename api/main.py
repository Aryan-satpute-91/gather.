"""Gather's FastAPI entry point, served by Uvicorn as api.main:app."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.core.config import Settings
from api.http.errors import register_error_handlers
from api.http.routes import router
from api.storage.database import Database
from api.storage.demo_data import seed_demo_events


def create_app(
    database_path: str | None = None,
    jwt_secret: str | None = None,
    admin_emails: set[str] | None = None,
) -> FastAPI:
    settings = Settings.load(database_path=database_path, jwt_secret=jwt_secret, admin_emails=admin_emails)
    database = Database(settings.database_path)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        with database.initialize() as connection:
            if settings.seed_demo_events:
                seed_demo_events(connection)
            yield

    app = FastAPI(title="Gather Event Booking API", version="1.0.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.database = database
    register_error_handlers(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.web_origins),
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    app.include_router(router)
    return app


app = create_app()
