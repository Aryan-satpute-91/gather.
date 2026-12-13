from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib
from io import BytesIO
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from api.main import create_app
from api.core.security import verify_password
from api.http.limits import ACCOUNT_LIMITS, IP_LIMITS, SMALL_BODY
from api.http import media
from api.services.event_images import MAX_ENCODED_LENGTH
from api.services.accounts import AccountService
from api.storage.users import UserRepository


@pytest.fixture()
def client(tmp_path):
    app = create_app(
        database_path=str(tmp_path / "events.sqlite"),
        jwt_secret="test-secret-for-pytest",
    )
    with TestClient(app) as test_client:
        yield test_client


def register(client, email="guest@example.com", role="user"):
    if email.strip().lower() == "host@example.com":
        with client.app.state.database.connect() as connection:
            AccountService(UserRepository(connection), client.app.state.settings).provision_admin("Alex Host", email, "secure-pass")
        response = client.post("/api/auth/login", json={"email": email, "password": "secure-pass"})
        assert response.status_code == 200
        return response.json()["data"]
    response = client.post(
        "/api/auth/register",
        json={"name": "Alex Guest", "email": email, "password": "secure-pass", "role": role},
    )
    assert response.status_code == 201
    return response.json()["data"]


def headers(session):
    return {"Authorization": f"Bearer {session['token']}"}


def future(hours=48):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def event_payload(**overrides):
    return {
        "code": "EVT-001",
        "name": "Night of Jazz",
        "venue": "Blue Hall",
        "category": "concert",
        "startsAt": future(),
        "price": 25,
        "seats": 4,
        **overrides,
    }


def create_event(client, admin, **overrides):
    response = client.post("/api/events", headers=headers(admin), json=event_payload(**overrides))
    assert response.status_code == 201
    return response.json()["data"]


def cover_image(size, color):
    with Image.new("RGB", size, color) as image, BytesIO() as output:
        image.save(output, format="PNG")
        return b64encode(output.getvalue()).decode("ascii")


def test_event_cover_can_be_published_replaced_and_removed(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    admin_headers = headers(admin)
    event_payload_image = cover_image((2000, 1000), "green")
    event = create_event(client, admin, image=event_payload_image)
    event_url = f"/api/events/{event['id']}"
    image_url = f"/api/events/images/{event['imageKey']}"
    signed_image = f"{image_url}?access={event['imageAccess']}"

    catalog = client.get("/api/events/search?q=Jazz", headers=headers(guest)).json()["data"]
    assert catalog[0]["imageKey"] == event["imageKey"]
    assert "image" not in catalog[0]
    assert client.get(image_url).status_code == 404
    cover = client.get(signed_image)
    assert cover.status_code == 200
    assert cover.headers["content-type"] == "image/webp"
    with Image.open(BytesIO(cover.content)) as image:
        assert image.size == (1600, 800)

    assert client.put(event_url, headers=headers(guest), json={"image": None}).status_code == 403
    preserved = client.put(event_url, headers=admin_headers, json={"venue": "New Hall"}).json()["data"]
    assert preserved["imageKey"] == event["imageKey"]

    replacement = client.put(event_url, headers=admin_headers, json={"image": cover_image((4, 6), "red")})
    assert replacement.status_code == 200
    replacement_event = replacement.json()["data"]
    replacement_url = f"/api/events/images/{replacement_event['imageKey']}?access={replacement_event['imageAccess']}"
    assert client.get(signed_image).status_code == 404
    with Image.open(BytesIO(client.get(replacement_url).content)) as image:
        assert image.size == (4, 6)

    removed = client.put(event_url, headers=admin_headers, json={"image": None})
    assert removed.json()["data"]["imageKey"] is None
    assert client.get(replacement_url).status_code == 404

    covered = client.put(event_url, headers=admin_headers, json={"image": event_payload_image}).json()["data"]
    assert client.delete(event_url, headers=admin_headers).status_code == 204
    assert client.get(f"/api/events/images/{covered['imageKey']}").status_code == 404


def test_invalid_event_cover_leaves_event_and_image_unchanged(client):
    admin = register(client, "host@example.com")
    admin_headers = headers(admin)
    event = create_event(client, admin, image=cover_image((4, 6), "blue"))
    event_url = f"/api/events/{event['id']}"
    image_url = f"/api/events/images/{event['imageKey']}"
    original_cover = client.get(image_url, params={"access": event.pop("imageAccess")})
    assert original_cover.status_code == 200

    invalid = b64encode(b"This is text, not an image.").decode("ascii")
    response = client.put(event_url, headers=admin_headers, json={"name": "Changed", "image": invalid})
    assert response.status_code == 400
    assert response.json() == {"error": "Choose a valid JPG, PNG, or WebP image."}
    oversized = client.post("/api/events", headers=admin_headers, json=event_payload(code="BIG", image="A" * (MAX_ENCODED_LENGTH + 4)))
    assert oversized.status_code == 413
    saved, = client.get("/api/events", headers=admin_headers).json()["data"]
    saved_cover = client.get(image_url, params={"access": saved.pop("imageAccess")})
    assert saved == event
    assert saved_cover.status_code == 200
    assert saved_cover.content == original_cover.content


def test_public_registration_cannot_grant_admin_access_and_login_checks_password(client):
    admin = register(client, "HOST@example.com")
    guest = register(client, "guest@example.com", role="admin")
    assert admin["user"]["role"] == "admin"
    assert guest["user"]["role"] == "user"

    logged_in = client.post("/api/auth/login", json={"email": "host@example.com", "password": "secure-pass"})
    assert logged_in.status_code == 200
    assert logged_in.json()["data"]["user"]["email"] == "host@example.com"
    assert client.post("/api/auth/login", json={"email": "host@example.com", "password": "wrong"}).status_code == 401


def test_configured_email_alone_does_not_make_an_admin(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "reserved@example.com")
    actor = register(client, "reserved@example.com", role="admin")
    assert actor["user"]["role"] == "user"
    assert client.post("/api/events", headers=headers(actor), json=event_payload()).status_code == 403


def test_password_verification_reads_existing_assessment_preview_hashes():
    salt = "salt-from-previous-preview"
    digest = hashlib.pbkdf2_hmac("sha256", b"secure-pass", salt.encode(), 120_000).hex()
    assert verify_password("secure-pass", f"{salt}:{digest}")
    assert not verify_password("wrong-pass", f"{salt}:{digest}")


def test_login_migrates_a_stored_password_and_logout_only_revokes_that_session(client):
    account = register(client)
    email = account["user"]["email"]
    salt = "salt-from-previous-preview"
    digest = hashlib.pbkdf2_hmac("sha256", b"secure-pass", salt.encode(), 120_000).hex()
    with client.app.state.database.connect() as connection:
        users = UserRepository(connection)
        row = users.by_email(email)
        users.update_password(row["id"], row["password_hash"], f"{salt}:{digest}")

    other = client.post("/api/auth/login", json={"email": email, "password": "secure-pass"}).json()["data"]
    with client.app.state.database.connect() as connection:
        assert UserRepository(connection).by_email(email)["password_hash"].startswith("$argon2id$")

    assert other["token"] != account["token"]
    assert client.post("/api/auth/logout", headers=headers(account)).status_code == 204
    assert client.get("/api/bookings/me", headers=headers(account)).status_code == 401
    assert client.get("/api/bookings/me", headers=headers(other)).status_code == 200


def test_authentication_limits_survive_a_new_app_instance(client, monkeypatch):
    monkeypatch.setitem(ACCOUNT_LIMITS, "login", (1, 300))
    credentials = {"email": "guest@example.com", "password": "wrong-password"}
    assert client.post("/api/auth/login", json=credentials).status_code == 401
    settings = client.app.state.settings
    app = create_app(database_path=settings.database_path, jwt_secret=settings.jwt_secret)
    with TestClient(app, client=("192.0.2.50", 55000)) as second_worker:
        response = second_worker.post("/api/auth/login", json=credentials)
        assert response.status_code == 429
        assert int(response.headers["Retry-After"]) > 0


def test_signup_rate_limit_and_streamed_body_limit(client, monkeypatch):
    monkeypatch.setitem(IP_LIMITS, "signup", (1, 900))
    register(client)
    response = client.post("/api/auth/register", json={
        "name": "Another guest", "email": "another@example.com", "password": "secure-pass",
    })
    assert response.status_code == 429

    content = iter((b" " * SMALL_BODY, b" "))
    oversized = client.post("/api/auth/login", headers={"Content-Type": "application/json"}, content=content)
    assert oversized.status_code == 413


def test_production_disables_docs_and_public_signup_without_verification(tmp_path, monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("WEB_ORIGIN", "https://gather.example.com")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "")
    with pytest.raises(ValueError, match="private JWT_SECRET"):
        create_app(database_path=str(tmp_path / "prod.sqlite"), jwt_secret="replace-this-with-a-long-random-secret")
    app = create_app(database_path=str(tmp_path / "prod.sqlite"), jwt_secret="p" * 42)
    with TestClient(app) as production:
        for path in ("/docs", "/redoc", "/openapi.json"):
            assert production.get(path).status_code == 404
        response = production.post("/api/auth/register", json={
            "name": "Preview signup", "email": "user@example.com", "password": "secure-pass",
        })
        assert response.status_code == 503


def test_signup_verification_requires_a_result_for_this_site(tmp_path, monkeypatch):
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "fixture-key")
    monkeypatch.setenv("TURNSTILE_HOSTNAMES", "gather.example.com")
    app = create_app(database_path=str(tmp_path / "signup.sqlite"), jwt_secret="test-for-signup-verification")
    result = {"success": True, "action": "signup", "hostname": "other.example.com"}

    def site_verify(url, *, data, timeout):
        assert url == "https://challenges.cloudflare.com/turnstile/v0/siteverify"
        assert data == {"secret": "fixture-key", "response": "fixture-challenge"}
        return httpx.Response(200, json=result, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", site_verify)
    payload = {"name": "Verified Guest", "email": "signup@example.com", "password": "secure-pass"}
    with TestClient(app) as challenge:
        assert challenge.post("/api/auth/register", json=payload).status_code == 400
        payload["challengeToken"] = "fixture-challenge"
        assert challenge.post("/api/auth/register", json=payload).status_code == 400
        result["hostname"] = "gather.example.com"
        assert challenge.post("/api/auth/register", json=payload).status_code == 201


def test_event_covers_expire_and_lists_have_a_page_limit(client, monkeypatch):
    admin = register(client, "host@example.com")
    first = create_event(client, admin, image=cover_image((10, 10), "blue"))
    create_event(client, admin, name="Another show", code="EVT-002", startsAt=future(hours=72))
    listing = client.get("/api/events?limit=1", headers=headers(admin)).json()
    assert [item["id"] for item in listing["data"]] == [first["id"]]
    assert listing["nextOffset"] == 1
    second_page = client.get("/api/events", params={"limit": 1, "offset": 1}, headers=headers(admin)).json()
    assert len(second_page["data"]) == 1
    assert second_page["nextOffset"] is None
    assert client.get("/api/events?limit=101", headers=headers(admin)).status_code == 400

    url = f"/api/events/images/{first['imageKey']}"
    assert client.get(url, params={"access": first["imageAccess"]}).status_code == 200
    clock = int(first["imageAccess"].partition(".")[0])
    monkeypatch.setattr(media, "time", SimpleNamespace(time=lambda: clock))
    assert client.get(url, params={"access": first["imageAccess"]}).status_code == 404


def test_account_deletion_checks_the_password_removes_owned_data_and_returns_future_seats(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    other = register(client, "other@example.com")
    event = create_event(client, admin)
    path = f"/api/events/{event['id']}"
    for account in (guest, other):
        assert client.post(f"{path}/book", headers=headers(account), json={"tickets": 1}).status_code == 201
    assert client.request("DELETE", "/api/auth/account", headers=headers(guest), json={"password": "wrong"}).status_code == 403
    assert client.request("DELETE", "/api/auth/account", headers=headers(guest), json={"password": "secure-pass"}).status_code == 204
    assert client.get("/api/bookings/me", headers=headers(guest)).status_code == 401
    assert len(client.get("/api/bookings/me", headers=headers(other)).json()["data"]) == 1
    assert client.get(path, headers=headers(other)).json()["data"]["seats"] == 3
    with client.app.state.database.connect() as connection:
        assert UserRepository(connection).by_email(guest["user"]["email"]) is None
        assert connection.execute("SELECT COUNT(*) FROM bookings WHERE user_id = ?", (guest["user"]["id"],)).fetchone()[0] == 0


def test_protected_admin_routes_and_duplicate_event_codes(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events", headers={"Authorization": "Bearer malformed.token.value"}).status_code == 401
    assert client.post("/api/events", headers=headers(guest), json=event_payload()).status_code == 403

    create_event(client, admin)
    duplicate = client.post("/api/events", headers=headers(admin), json=event_payload(name="Another show"))
    assert duplicate.status_code == 409
    assert "unique" in duplicate.json()["error"].lower()


def test_booking_snapshots_price_and_decrements_inventory(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin)

    booked = client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": 2})
    assert booked.status_code == 201
    assert booked.json()["data"]["totalPrice"] == 50

    updated = client.put(f"/api/events/{event['id']}", headers=headers(admin), json={"price": 40})
    assert updated.status_code == 200
    assert updated.json()["data"]["seats"] == 2
    history = client.get("/api/bookings/me", headers=headers(guest)).json()["data"]
    assert history[0]["totalPrice"] == 50


def test_booking_rejects_an_outdated_checkout_price_without_using_seats(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin)
    detail = f"/api/events/{event['id']}"

    updated = client.put(detail, headers=headers(admin), json={"price": 40})
    assert updated.status_code == 200
    stale = client.post(f"{detail}/book", headers=headers(guest), json={"tickets": 2, "expectedPrice": event["price"]})
    assert stale.status_code == 409
    assert client.get(detail, headers=headers(guest)).json()["data"]["seats"] == event["seats"]
    assert client.get("/api/bookings/me", headers=headers(guest)).json()["data"] == []

    booked = client.post(f"{detail}/book", headers=headers(guest), json={"tickets": 2, "expectedPrice": 40})
    assert booked.status_code == 201
    assert booked.json()["data"]["totalPrice"] == 80


def test_event_details_report_current_seats_even_after_the_event_starts(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin)
    detail = f"/api/events/{event['id']}"

    assert client.get(detail).status_code == 401
    booked = client.post(f"{detail}/book", headers=headers(guest), json={"tickets": 3})
    assert booked.status_code == 201
    assert client.get(detail, headers=headers(guest)).json()["data"]["seats"] == 1

    updated = client.put(detail, headers=headers(admin), json={"startsAt": future(hours=-1)})
    assert updated.status_code == 200
    assert client.get(detail, headers=headers(guest)).json()["data"] == updated.json()["data"]
    assert client.get("/api/events/missing", headers=headers(guest)).status_code == 404


@pytest.mark.parametrize("tickets,expected_status", [(0, 400), (-1, 400), (1.5, 400), ("2", 400), (5, 409)])
def test_invalid_ticket_count_does_not_change_inventory(client, tickets, expected_status):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin)
    response = client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": tickets})
    assert response.status_code == expected_status
    available = client.get("/api/events", headers=headers(guest)).json()["data"][0]["seats"]
    assert available == 4


def test_booking_rejects_an_event_that_has_started(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, startsAt=future(hours=-1))
    response = client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": 1})
    assert response.status_code == 409
    assert "started" in response.json()["error"].lower()


def test_cancellation_is_owner_only_single_use_and_restores_inventory(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    other = register(client, "other@example.com")
    event = create_event(client, admin)
    booking = client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": 3}).json()["data"]

    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers(other)).status_code == 404
    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers(guest))
    assert cancelled.status_code == 200
    assert cancelled.json()["data"]["status"] == "cancelled"
    assert client.get("/api/events", headers=headers(guest)).json()["data"][0]["seats"] == 4
    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers(guest)).status_code == 409


def test_search_filters_by_text_category_date_and_price(client):
    admin = register(client, "host@example.com")
    create_event(client, admin, code="JAZZ-1", price=25)
    create_event(client, admin, code="CONF-1", name="Craft Conf", venue="North Center", category="conference", price=100)
    guest = register(client)

    assert len(client.get("/api/events/search?q=blue", headers=headers(guest)).json()["data"]) == 1
    assert len(client.get("/api/events/search?category=conference&minPrice=50", headers=headers(guest)).json()["data"]) == 1
    date_range = {"from": future(hours=-1), "to": future(hours=96), "maxPrice": 30}
    assert len(client.get("/api/events/search", params=date_range, headers=headers(guest)).json()["data"]) == 1


def test_admin_cannot_reduce_inventory_below_confirmed_bookings_and_can_add_seats(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin)
    client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": 3})

    invalid = client.put(f"/api/events/{event['id']}", headers=headers(admin), json={"seats": 0})
    assert invalid.status_code == 409
    added = client.post(f"/api/events/{event['id']}/add-seats", headers=headers(admin), json={"seats": 2})
    assert added.status_code == 200
    assert added.json()["data"]["seats"] == 3


def test_event_deletion_is_admin_only_and_preserves_booking_history(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    booked_event = create_event(client, admin)
    client.post(f"/api/events/{booked_event['id']}/book", headers=headers(guest), json={"tickets": 1})
    assert client.delete(f"/api/events/{booked_event['id']}", headers=headers(admin)).status_code == 409

    removable = create_event(client, admin, code="EVT-002", name="Open Stage")
    assert client.delete(f"/api/events/{removable['id']}", headers=headers(guest)).status_code == 403
    assert client.delete(f"/api/events/{removable['id']}", headers=headers(admin)).status_code == 204


def test_two_requests_cannot_book_the_same_seat(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, seats=1)
    path = f"/api/events/{event['id']}/book"

    def book(_attempt):
        return client.post(path, headers=headers(guest), json={"tickets": 1}).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(book, range(2))) == [201, 409]
    assert client.get("/api/events", headers=headers(guest)).json()["data"][0]["seats"] == 0
    assert len(client.get("/api/bookings/me", headers=headers(guest)).json()["data"]) == 1


def test_date_range_includes_the_end_day_and_rejects_reversed_ranges(client):
    admin = register(client, "host@example.com")
    upcoming = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=18, minute=0, second=0)
    day = upcoming.date().isoformat()
    created = create_event(client, admin, startsAt=upcoming.isoformat())
    response = client.get("/api/events/search", headers=headers(admin), params={"from": day, "to": day})
    assert [event["id"] for event in response.json()["data"]] == [created["id"]]

    reversed_range = client.get("/api/events/search", headers=headers(admin), params={
        "from": upcoming.isoformat(),
        "to": (upcoming - timedelta(days=1)).isoformat(),
    })
    assert reversed_range.status_code == 400
    assert "from date" in reversed_range.json()["error"]


def test_request_errors_use_one_public_envelope(client):
    assert client.get("/api/missing").json() == {"error": "Not Found"}
    anonymous = client.get("/api/events")
    assert anonymous.status_code == 401
    assert anonymous.headers["WWW-Authenticate"] == "Bearer"
    assert client.post("/api/auth/login", content="{", headers={"Content-Type": "application/json"}).json() == {
        "error": "Request body must contain valid JSON.",
    }

    @client.app.get("/api/test-error")
    def unexpected():
        raise RuntimeError("Internal details must stay in the server log")

    failed = client.get("/api/test-error", headers={"Origin": "http://localhost:5173"})
    assert failed.status_code == 500
    assert failed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert failed.json() == {"error": "Something went wrong on the server. Please try again."}
