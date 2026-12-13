from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from api.main import create_app
from api.services import bookings
from api.tests.test_api import client, create_event, event_payload, future, headers, register


def test_all_assessment_protected_routes_require_a_valid_session(client):
    event = "/api/events/example-event"
    requests = [
        ("GET", "/api/events", None),
        ("GET", "/api/events/search", None),
        ("POST", "/api/events", event_payload()),
        ("PUT", event, {"venue": "Another Hall"}),
        ("DELETE", event, None),
        ("POST", f"{event}/add-seats", {"seats": 50}),
        ("POST", f"{event}/book", {"tickets": 2}),
        ("GET", "/api/bookings/me", None),
        ("POST", "/api/bookings/example-booking/cancel", None),
    ]
    for method, path, payload in requests:
        for request_headers in ({}, {"Authorization": "Bearer invalid-session"}):
            assert client.request(method, path, json=payload, headers=request_headers).status_code == 401, path


def test_admin_actions_are_forbidden_for_regular_users(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, seats=5)
    path = f"/api/events/{event['id']}"
    for method, url, payload in (
        ("POST", "/api/events", event_payload(code="GUEST")),
        ("PUT", path, {"venue": "Changed Hall"}),
        ("DELETE", path, None),
        ("POST", f"{path}/add-seats", {"seats": 50}),
    ):
        assert client.request(method, url, json=payload, headers=headers(guest)).status_code == 403
    assert client.get(path, headers=headers(admin)).json()["data"]["seats"] == 5


def test_upcoming_and_search_fields_are_independent(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    concert = create_event(client, admin, name="Jazz at Night", venue="Blue Hall", price=200)
    workshop = create_event(client, admin, code="EVT-002", name="Ceramics", venue="Pink Studio",
                            category="workshop", price=250, startsAt=future(hours=96))
    create_event(client, admin, code="EVT-003", startsAt=future(hours=-24))
    assert [item["id"] for item in client.get("/api/events", headers=headers(guest)).json()["data"]] == [
        concert["id"], workshop["id"],
    ]
    for filters, expected in (
        ({"name": "Jazz"}, [concert["id"]]),
        ({"venue": "Studio"}, [workshop["id"]]),
        ({"category": "workshop"}, [workshop["id"]]),
        ({"from": future(hours=72), "to": future(hours=120)}, [workshop["id"]]),
        ({"minPrice": 195, "maxPrice": 205}, [concert["id"]]),
        ({"name": "Unlisted performer"}, []),
    ):
        response = client.get("/api/events/search", headers=headers(guest), params=filters)
        assert response.status_code == 200
        assert [item["id"] for item in response.json()["data"]] == expected


def test_duplicate_update_preserves_event_and_identifies_the_code_field(client):
    admin = register(client, "host@example.com")
    first = create_event(client, admin)
    second = create_event(client, admin, code="EVT-002", name="Second Show")
    path = f"/api/events/{second['id']}"
    before = client.get(path, headers=headers(admin)).json()["data"]
    duplicate = client.put(path, headers=headers(admin), json={"code": first["code"], "name": "Unsaved change"})
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "event_code_taken"
    assert client.get(path, headers=headers(admin)).json()["data"] == before


def test_add_fifty_seats_and_delete_unused_event(client):
    admin = register(client, "host@example.com")
    event = create_event(client, admin, seats=5)
    path = f"/api/events/{event['id']}"
    for quantity in (0, -1, 1.5):
        invalid = client.post(f"{path}/add-seats", headers=headers(admin), json={"seats": quantity})
        assert invalid.status_code == 400
    assert client.get(path, headers=headers(admin)).json()["data"]["seats"] == 5
    assert client.post(f"{path}/add-seats", headers=headers(admin), json={"seats": 50}).json()["data"]["seats"] == 55
    assert client.delete(path, headers=headers(admin)).status_code == 204
    assert client.get("/api/events", headers=headers(admin)).json()["data"] == []


@pytest.mark.parametrize(
    "payload,status", [({"tickets": 0}, 400), ({"tickets": -1}, 400), ({"tickets": 1.5}, 400), ({}, 400), ({"tickets": 6}, 409)],
)
def test_rejected_quantities_leave_five_seats_and_no_bookings(client, payload, status):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, seats=5, price=200)
    path = f"/api/events/{event['id']}"
    response = client.post(f"{path}/book", headers=headers(guest), json=payload)
    assert response.status_code == status
    assert response.json()["error"]
    assert client.get(path, headers=headers(guest)).json()["data"]["seats"] == 5
    assert client.get("/api/bookings/me", headers=headers(guest)).json()["data"] == []


def test_booking_at_exact_start_and_cancelling_at_exact_start_are_rejected(client, monkeypatch):
    admin = register(client, "host@example.com")
    guest = register(client)
    starts_at = datetime.now(timezone.utc) + timedelta(days=2)
    event = create_event(client, admin, seats=5, startsAt=starts_at.isoformat())
    path = f"/api/events/{event['id']}"
    booked = client.post(f"{path}/book", headers=headers(guest), json={"tickets": 2}).json()["data"]
    monkeypatch.setattr(bookings, "utc_now", lambda: starts_at)
    assert client.post(f"{path}/book", headers=headers(guest), json={"tickets": 1}).status_code == 409
    assert client.post(f"/api/bookings/{booked['id']}/cancel", headers=headers(guest)).status_code == 409
    assert client.get(path, headers=headers(guest)).json()["data"]["seats"] == 3
    assert client.get("/api/bookings/me", headers=headers(guest)).json()["data"] == [booked]


def test_booking_total_preserves_decimal_amount(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, price=0.10)
    booked = client.post(f"/api/events/{event['id']}/book", headers=headers(guest), json={"tickets": 3})
    assert booked.status_code == 201
    assert booked.json()["data"]["totalPrice"] == 0.30
    assert client.get("/api/bookings/me", headers=headers(guest)).json()["data"][0]["totalPrice"] == 0.30


def test_concurrent_cancellation_returns_seats_once(client):
    admin = register(client, "host@example.com")
    guest = register(client)
    event = create_event(client, admin, seats=5, price=200)
    path = f"/api/events/{event['id']}"
    booked = client.post(f"{path}/book", headers=headers(guest), json={"tickets": 5}).json()["data"]
    assert client.get(path, headers=headers(guest)).json()["data"]["seats"] == 0
    assert client.post(f"{path}/book", headers=headers(guest), json={"tickets": 1}).status_code == 409
    cancel_url = f"/api/bookings/{booked['id']}/cancel"

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = pool.map(lambda _: client.post(cancel_url, headers=headers(guest)).status_code, range(2))
        assert sorted(outcomes) == [200, 409]
    assert client.get(path, headers=headers(guest)).json()["data"]["seats"] == 5
    assert client.get("/api/bookings/me", headers=headers(guest)).json()["data"][0]["status"] == "cancelled"


def test_booking_price_ownership_and_inventory_survive_restart(tmp_path):
    config = {"database_path": str(tmp_path / "assessment.sqlite"), "jwt_secret": "assessment-fixture-signing-key"}
    with TestClient(create_app(**config)) as first:
        admin = register(first, "host@example.com")
        alice = register(first, "alice@example.com")
        bob = register(first, "bob@example.com")
        event = create_event(first, admin, seats=5, price=200)
        path = f"/api/events/{event['id']}"
        booked = first.post(f"{path}/book", headers=headers(alice), json={"tickets": 2}).json()["data"]
        assert booked["status"] == "confirmed"
        assert booked["totalPrice"] == 400
        assert first.put(path, headers=headers(admin), json={"price": 250}).status_code == 200

    with TestClient(create_app(**config)) as restarted:
        assert restarted.get(path, headers=headers(alice)).json()["data"]["seats"] == 3
        assert restarted.get("/api/bookings/me", headers=headers(alice)).json()["data"] == [booked]
        assert restarted.get("/api/bookings/me", headers=headers(bob)).json()["data"] == []
        cancel_url = f"/api/bookings/{booked['id']}/cancel"
        assert restarted.post(cancel_url, headers=headers(bob)).status_code == 404
        assert restarted.get(path, headers=headers(alice)).json()["data"]["seats"] == 3
        cancelled = restarted.post(cancel_url, headers=headers(alice)).json()["data"]
        assert cancelled["status"] == "cancelled"
        assert cancelled["totalPrice"] == 400
        assert restarted.post(cancel_url, headers=headers(alice)).status_code == 409
        assert restarted.get(path, headers=headers(alice)).json()["data"]["seats"] == 5
