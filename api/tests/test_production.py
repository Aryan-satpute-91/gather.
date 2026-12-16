from secrets import token_urlsafe

import pytest
from fastapi.testclient import TestClient

from api.production import create_site


@pytest.fixture
def production_site(tmp_path, monkeypatch):
    volume = tmp_path / "volume"
    volume.mkdir()
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("WEB_ORIGIN", "")
    monkeypatch.setenv("JWT_SECRET", token_urlsafe(48))
    monkeypatch.setenv("DATABASE_PATH", str(volume / "events.sqlite"))
    monkeypatch.setenv("RAILWAY_SERVICE_ID", "gather-test")
    monkeypatch.setenv("RAILWAY_VOLUME_MOUNT_PATH", str(volume))
    web = tmp_path / "web"
    (web / "assets").mkdir(parents=True)
    (web / "assets" / "app.js").write_text("/* Gather build */", encoding="utf-8")
    (web / "index.html").write_text("<title>Gather</title>", encoding="utf-8")
    (web / "favicon.svg").write_text("<svg/>", encoding="utf-8")
    return web


def test_production_serves_frontend_and_api_on_one_origin(production_site):
    with TestClient(create_site(production_site)) as client:
        assert client.get("/api/health").json() == {"data": {"status": "ok"}}
        assert client.get("/sign-in?next=%2Fmanage").text == "<title>Gather</title>"
        assert client.head("/manage").status_code == 200
        assert client.get("/assets/app.js").text == "/* Gather build */"
        assert client.get("/favicon.svg").status_code == 200
        assert client.get("/unknown", headers={"Accept": "text/html"}).text == "<title>Gather</title>"
        assert client.get("/unknown", headers={"Accept": "text/html"}).status_code == 404
        assert client.get("/api/missing").status_code == 404
        assert client.get("/openapi.json").status_code == 404
        assert client.get("/events.sqlite").status_code == 404


def test_railway_requires_the_volume_and_a_database_path_inside_it(production_site, monkeypatch):
    monkeypatch.setenv("DATABASE_PATH", str(production_site / "events.sqlite"))
    with pytest.raises(RuntimeError, match="inside the attached volume"):
        create_site(production_site)

    monkeypatch.delenv("RAILWAY_VOLUME_MOUNT_PATH")
    with pytest.raises(RuntimeError, match="Attach the Railway SQLite volume"):
        create_site(production_site)
