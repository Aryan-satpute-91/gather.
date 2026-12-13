from sqlite3 import Connection, IntegrityError


SQLITE_MAX_INTEGER = 2**63 - 1
EVENT_WITH_IMAGE = """
    SELECT events.*, event_images.image_key
    FROM events LEFT JOIN event_images ON event_images.event_id = events.id
"""


class EventRepository:
    def __init__(self, connection: Connection):
        self.connection = connection

    def get(self, event_id: str):
        return self.connection.execute(f"{EVENT_WITH_IMAGE} WHERE events.id = ?", (event_id,)).fetchone()

    def search(
        self, *, after: str, limit: int, offset: int, query: str = "", name: str = "", venue: str = "", category: str = "",
        from_date: str | None = None, to_date: str | None = None,
        min_price: float | None = None, max_price: float | None = None,
    ):
        conditions = ["starts_at > ?"]
        parameters = [after]
        if query:
            conditions.append("(name LIKE ? COLLATE NOCASE OR venue LIKE ? COLLATE NOCASE OR category LIKE ? COLLATE NOCASE)")
            parameters.extend([f"%{query}%"] * 3)
        for clause, value in (
            ("name LIKE ? COLLATE NOCASE", f"%{name}%" if name else None),
            ("venue LIKE ? COLLATE NOCASE", f"%{venue}%" if venue else None),
            ("category = ? COLLATE NOCASE", category or None),
            ("starts_at >= ?", from_date),
            ("starts_at <= ?", to_date),
            ("price >= ?", min_price),
            ("price <= ?", max_price),
        ):
            if value is not None:
                conditions.append(clause)
                parameters.append(value)
        where = " AND ".join(conditions)
        return self.connection.execute(
            f"{EVENT_WITH_IMAGE} WHERE {where} ORDER BY starts_at, events.id LIMIT ? OFFSET ?",
            (*parameters, limit, offset),
        ).fetchall()

    def get_image(self, image_key: str) -> bytes | None:
        row = self.connection.execute(
            "SELECT content FROM event_images WHERE image_key = ?", (image_key,),
        ).fetchone()
        return row["content"] if row else None

    def set_image(self, event_id: str, image_key: str, content: bytes) -> None:
        self.connection.execute(
            """INSERT INTO event_images (event_id, image_key, content) VALUES (?, ?, ?)
               ON CONFLICT(event_id) DO UPDATE SET image_key = excluded.image_key, content = excluded.content""",
            (event_id, image_key, content),
        )

    def remove_image(self, event_id: str) -> None:
        self.connection.execute("DELETE FROM event_images WHERE event_id = ?", (event_id,))

    def insert(self, event: dict) -> bool:
        return bool(self.connection.execute(
            """INSERT INTO events (id, code, name, venue, category, starts_at, price, seats, created_at)
               VALUES (:id, :code, :name, :venue, :category, :starts_at, :price, :seats, :created_at)
               ON CONFLICT(code) DO NOTHING""", event,
        ).rowcount)

    def update(self, event: dict) -> bool:
        try:
            self.connection.execute(
                """UPDATE events SET code = :code, name = :name, venue = :venue, category = :category,
                   starts_at = :starts_at, price = :price, seats = :seats WHERE id = :id""", event,
            )
        except IntegrityError as error:
            if str(error) == "UNIQUE constraint failed: events.code":
                return False
            raise
        return True

    def delete(self, event_id: str) -> None:
        self.connection.execute("DELETE FROM events WHERE id = ?", (event_id,))

    def take_seats(self, event_id: str, seats: int) -> bool:
        return bool(self.connection.execute(
            "UPDATE events SET seats = seats - ? WHERE id = ? AND seats >= ?", (seats, event_id, seats),
        ).rowcount)

    def return_seats(self, event_id: str, seats: int) -> bool:
        return bool(self.connection.execute(
            "UPDATE events SET seats = seats + ? WHERE id = ? AND seats <= ?",
            (seats, event_id, SQLITE_MAX_INTEGER - seats),
        ).rowcount)
