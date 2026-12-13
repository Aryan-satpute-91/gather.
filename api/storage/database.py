"""File-backed SQLite setup and lifecycle."""

import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4


SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    venue TEXT NOT NULL,
    category TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    price REAL NOT NULL CHECK(price >= 0),
    seats INTEGER NOT NULL CHECK(seats >= 0),
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    event_id TEXT NOT NULL REFERENCES events(id),
    tickets INTEGER NOT NULL CHECK(tickets > 0),
    total_price REAL NOT NULL CHECK(total_price >= 0),
    booked_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('confirmed', 'cancelled'))
);
CREATE TABLE IF NOT EXISTS event_images (
    event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    image_key TEXT NOT NULL UNIQUE,
    content BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS revoked_sessions (
    token_digest TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS request_limits (
    bucket TEXT PRIMARY KEY,
    hits INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, booked_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings(event_id, status);
CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expiry ON revoked_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_request_limits_expiry ON request_limits(expires_at);
"""


class Database:
    def __init__(self, path: str):
        self.in_memory = path == ":memory:"
        self.path = f"file:gather-{uuid4()}?mode=memory&cache=shared" if self.in_memory else path

    @contextmanager
    def connect(self):
        # A sync dependency may be opened and used by different FastAPI workers.
        connection = sqlite3.connect(self.path, uri=self.in_memory, check_same_thread=False, isolation_level=None)
        with closing(connection):
            connection.row_factory = sqlite3.Row
            connection.execute("PRAGMA foreign_keys = ON")
            yield connection

    @contextmanager
    def initialize(self):
        if not self.in_memory:
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        # Hold the startup connection open to keep a shared in-memory database alive.
        with self.connect() as connection:
            if not self.in_memory:
                connection.execute("PRAGMA journal_mode = WAL")
            connection.executescript(SCHEMA)
            yield connection


@contextmanager
def transaction(connection: sqlite3.Connection):
    """Reserve write access before reading inventory or booking history."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        yield
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
