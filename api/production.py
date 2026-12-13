"""Serve the built Gather frontend and API on one origin."""

import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.core.config import ROOT, Settings
from api.main import create_app


APP_PAGES = {"/", "/sign-in", "/register", "/bookings", "/manage", "/account", "/privacy", "/terms"}


def require_railway_volume(settings: Settings) -> None:
    if not os.environ.get("RAILWAY_SERVICE_ID"):
        return

    if not settings.production:
        raise RuntimeError("Set APP_ENV=production for the Railway deployment.")

    mount_path = os.environ.get("RAILWAY_VOLUME_MOUNT_PATH")
    if not mount_path or not Path(mount_path).is_dir():
        raise RuntimeError("Attach the Railway SQLite volume before starting Gather.")

    database_path = Path(settings.database_path).resolve()
    if not database_path.is_relative_to(Path(mount_path).resolve()):
        raise RuntimeError("Set DATABASE_PATH to a file inside the attached volume.")


def create_site(web_root: Path = ROOT / "web" / "dist") -> FastAPI:
    index = web_root / "index.html"
    if not index.is_file():
        raise RuntimeError("Build the Gather frontend before starting the production server.")

    app = create_app()
    require_railway_volume(app.state.settings)
    app.mount("/assets", StaticFiles(directory=web_root / "assets"), name="web-assets")

    @app.api_route("/favicon.svg", methods=["GET", "HEAD"], include_in_schema=False)
    def favicon():
        return FileResponse(web_root / "favicon.svg")

    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def page(path: str, request: Request):
        pathname = "/" + path.rstrip("/")
        if pathname == "/api" or pathname.startswith("/api/"):
            raise HTTPException(status_code=404, detail="Not found")
        if pathname in APP_PAGES:
            return FileResponse(index, headers={"Cache-Control": "no-cache"})

        accepts_html = "text/html" in request.headers.get("accept", "")
        if accepts_html and not Path(pathname).suffix:
            return FileResponse(index, status_code=404, headers={"Cache-Control": "no-store"})
        raise HTTPException(status_code=404, detail="Not found")

    return app
