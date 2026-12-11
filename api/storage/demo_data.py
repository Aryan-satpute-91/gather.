"""Small, repeatable event catalog for the local demo app."""

from datetime import timedelta
from sqlite3 import Connection
from uuid import uuid4

from api.core.dates import utc_now
from api.storage.database import transaction


DEMO_EVENTS = [
    (2, "GATH-001", "After Hours: Live Sessions", "Greenhouse Hall", "concert", 32, 48),
    (4, "GATH-002", "The Sunday Listening Club", "Blue Room", "workshop", 18, 48),
    (18, "GATH-003", "Midnight at the Museum", "Meridian Museum", "theatre", 32, 54),
    (25, "GATH-004", "The Wildflower Table", "Juniper House", "workshop", 48, 24),
    (39, "GATH-005", "Sunroom Sessions", "The Glasshouse", "concert", 28, 110),
    (46, "GATH-006", "Future Built: Creative Summit", "Foundry Hall", "conference", 85, 180),
    (54, "GATH-007", "City Lights 10K", "Riverside Park", "sports", 18, 240),
    (66, "GATH-008", "House of Echoes", "The Lantern Theatre", "theatre", 42, 76),
    (74, "GATH-009", "Clay & Cabernet", "Little Kiln Studio", "workshop", 56, 20),
    (81, "GATH-010", "Skyline Jazz Picnic", "Vista Rooftop", "concert", 36, 90),
    (95, "GATH-011", "Saturday Design Assembly", "North Dock Studio", "conference", 64, 130),
    (102, "GATH-012", "Rooftop Film Club: First Light", "Solstice Terrace", "theatre", 24, 68),
]


def seed_demo_events(connection: Connection) -> None:
    """Add the sample catalog once; preserve events already in the database."""
    now = utc_now()
    rows = [
        (
            str(uuid4()), code, name, venue, category,
            (now + timedelta(days=days)).isoformat(), price, seats, now.isoformat(),
        )
        for days, code, name, venue, category, price, seats in DEMO_EVENTS
    ]
    with transaction(connection):
        connection.executemany(
            """INSERT INTO events (id, code, name, venue, category, starts_at, price, seats, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(code) DO NOTHING""",
            rows,
        )
