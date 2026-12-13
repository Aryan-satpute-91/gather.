from sqlite3 import Connection


BOOKING_WITH_EVENT = """
    SELECT b.*, e.name AS event_name, e.venue, e.starts_at,
           e.code AS event_code, e.category AS event_category, i.image_key AS event_image_key
    FROM bookings b JOIN events e ON e.id = b.event_id
    LEFT JOIN event_images i ON i.event_id = e.id
"""


class BookingRepository:
    def __init__(self, connection: Connection):
        self.connection = connection

    def get(self, booking_id: str):
        return self.connection.execute(f"{BOOKING_WITH_EVENT} WHERE b.id = ?", (booking_id,)).fetchone()

    def get_for_user(self, booking_id: str, user_id: str):
        return self.connection.execute(
            f"{BOOKING_WITH_EVENT} WHERE b.id = ? AND b.user_id = ?", (booking_id, user_id),
        ).fetchone()

    def for_user(self, user_id: str, *, limit: int, offset: int):
        return self.connection.execute(
            f"{BOOKING_WITH_EVENT} WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id LIMIT ? OFFSET ?",
            (user_id, limit, offset),
        ).fetchall()

    def has_history(self, event_id: str) -> bool:
        return self.connection.execute("SELECT 1 FROM bookings WHERE event_id = ? LIMIT 1", (event_id,)).fetchone() is not None

    def upcoming_for_user(self, user_id: str, after: str):
        return self.connection.execute(
            """SELECT b.event_id, b.tickets FROM bookings b JOIN events e ON e.id = b.event_id
               WHERE b.user_id = ? AND b.status = 'confirmed' AND e.starts_at > ?""",
            (user_id, after),
        ).fetchall()

    def delete_for_user(self, user_id: str) -> None:
        self.connection.execute("DELETE FROM bookings WHERE user_id = ?", (user_id,))

    def confirmed_tickets(self, event_id: str) -> int:
        rows = self.connection.execute(
            "SELECT tickets FROM bookings WHERE event_id = ? AND status = 'confirmed'", (event_id,),
        )
        return sum(row["tickets"] for row in rows)

    def insert(self, booking: dict) -> None:
        self.connection.execute(
            """INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status)
               VALUES (:id, :user_id, :event_id, :tickets, :total_price, :booked_at, :status)""", booking,
        )

    def cancel(self, booking_id: str, user_id: str) -> None:
        self.connection.execute("UPDATE bookings SET status = 'cancelled' WHERE id = ? AND user_id = ?", (booking_id, user_id))
