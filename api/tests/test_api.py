from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib

import pytest
from fastapi.testclient import TestClient

from api.main import create_app
from api.core.security import verify_password


@pytest.fixture()
def client(tmp_path):
    app = create_app(
        database_path=str(tmp_path / "events.sqlite"),
        jwt_secret="test-secret-for-pytest",
        admin_emails={"host@example.com"},
    )
    with TestClient(app) as test_client:
        yield test_client


def register(client, email="guest@example.com", role="user"):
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


def test_registration_uses_admin_allowlist_and_login_checks_password(client):
    admin = register(client, "HOST@example.com", role="user")
    guest = register(client, "guest@example.com", role="admin")
    assert admin["user"]["role"] == "admin"
    assert guest["user"]["role"] == "user"

    logged_in = client.post("/api/auth/login", json={"email": "host@example.com", "password": "secure-pass"})
    assert logged_in.status_code == 200
    assert logged_in.json()["data"]["user"]["email"] == "host@example.com"
    assert client.post("/api/auth/login", json={"email": "host@example.com", "password": "wrong"}).status_code == 401


def test_password_verification_reads_existing_assessment_preview_hashes():
    salt = "salt-from-previous-preview"
    digest = hashlib.pbkdf2_hmac("sha256", b"secure-pass", salt.encode(), 120_000).hex()
    assert verify_password("secure-pass", f"{salt}:{digest}")
    assert not verify_password("wrong-pass", f"{salt}:{digest}")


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

    assert client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers(other)).status_code == 403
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
