"""Event booking domain rules and SQLite operations."""

from datetime import datetime, timezone
from math import isfinite
from threading import RLock
from uuid import uuid4

from api.database import Database
from api.security import hash_password, verify_password


class DomainError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_datetime(value) -> str:
    if isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            raise DomainError("A valid event date and time is required.") from None
    elif isinstance(value, datetime):
        parsed = value
    else:
        raise DomainError("A valid event date and time is required.")
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).isoformat()


def user_view(row):
    return {"id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"], "createdAt": row["created_at"]}


def event_view(row):
    return {"id": row["id"], "code": row["code"], "name": row["name"], "venue": row["venue"], "category": row["category"], "startsAt": row["starts_at"], "price": row["price"], "seats": row["seats"], "createdAt": row["created_at"]}


def booking_view(row):
    return {"id": row["id"], "userId": row["user_id"], "eventId": row["event_id"], "eventName": row["event_name"], "venue": row["venue"], "startsAt": row["starts_at"], "tickets": row["tickets"], "totalPrice": row["total_price"], "bookedAt": row["booked_at"], "status": row["status"]}


class BookingService:
    def __init__(self, database: Database):
        self.database = database
        self.connection = database.connection
        self.lock = RLock()

    def register(self, name: str, email: str, password: str, role: str = "user") -> dict:
        if not isinstance(name, str) or len(name.strip()) < 2:
            raise DomainError("Name must be at least 2 characters.")
        if not isinstance(email, str) or "@" not in email or "." not in email.rsplit("@", 1)[-1]:
            raise DomainError("Enter a valid email address.")
        if not isinstance(password, str) or len(password) < 8:
            raise DomainError("Password must be at least 8 characters.")
        normalized_email = email.strip().lower()
        user = {"id": str(uuid4()), "name": name.strip(), "email": normalized_email, "password_hash": hash_password(password), "role": "admin" if role == "admin" else "user", "created_at": now_iso()}
        try:
            self.connection.execute("INSERT INTO users (id,name,email,password_hash,role,created_at) VALUES (:id,:name,:email,:password_hash,:role,:created_at)", user)
        except Exception as error:
            if "UNIQUE constraint failed" in str(error):
                raise DomainError("An account with this email already exists.", 409) from None
            raise
        return user_view(user)

    def login(self, email: str, password: str) -> dict:
        row = self.connection.execute("SELECT * FROM users WHERE email=?", (str(email or "").strip().lower(),)).fetchone()
        if not row or not isinstance(password, str) or not verify_password(password, row["password_hash"]):
            raise DomainError("Email or password is incorrect.", 401)
        if "$" not in row["password_hash"]:
            self.connection.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(password), row["id"]))
        return user_view(row)

    def get_user(self, user_id: str) -> dict | None:
        row = self.connection.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        return user_view(row) if row else None

    def _require_admin(self, actor_id: str) -> None:
        user = self.get_user(actor_id)
        if not user or user["role"] != "admin":
            raise DomainError("Administrator access is required.", 403)

    def _event_input(self, values: dict, require_all: bool) -> dict:
        keys = ("code", "name", "venue", "category")
        result = {}
        for key in keys:
            value = values.get(key)
            if not isinstance(value, str) or not value.strip():
                raise DomainError(f"{key.capitalize()} is required.")
            result[key] = value.strip()
        result["starts_at"] = normalize_datetime(values.get("startsAt", values.get("starts_at")))
        price = values.get("price")
        seats = values.get("seats")
        if isinstance(price, bool) or not isinstance(price, (int, float)) or not isfinite(price) or price < 0:
            raise DomainError("Ticket price must be zero or more.")
        if type(seats) is not int or seats < 0:
            raise DomainError("Seats must be a whole number of zero or more.")
        result["price"] = float(price)
        result["seats"] = seats
        return result

    def create_event(self, actor_id: str, values: dict) -> dict:
        self._require_admin(actor_id)
        event = self._event_input(values, True)
        row = {"id": str(uuid4()), **event, "created_at": now_iso()}
        try:
            self.connection.execute("INSERT INTO events (id,code,name,venue,category,starts_at,price,seats,created_at) VALUES (:id,:code,:name,:venue,:category,:starts_at,:price,:seats,:created_at)", row)
        except Exception as error:
            if "UNIQUE constraint failed" in str(error):
                raise DomainError("Event code must be unique.", 409) from None
            raise
        return event_view(row)

    def get_event(self, event_id: str):
        row = self.connection.execute("SELECT * FROM events WHERE id=?", (event_id,)).fetchone()
        return event_view(row) if row else None

    def update_event(self, actor_id: str, event_id: str, updates: dict) -> dict:
        self._require_admin(actor_id)
        current = self.get_event(event_id)
        if not current:
            raise DomainError("Event not found.", 404)
        values = {**current, **updates}
        values["startsAt"] = values.pop("startsAt", current["startsAt"])
        event = self._event_input(values, False)
        booked = self.connection.execute("SELECT COALESCE(SUM(tickets),0) AS total FROM bookings WHERE event_id=? AND status='confirmed'", (event_id,)).fetchone()["total"]
        if event["seats"] < booked:
            raise DomainError(f"Available seats cannot be lower than {booked}, the number already booked.", 409)
        try:
            self.connection.execute("UPDATE events SET code=?,name=?,venue=?,category=?,starts_at=?,price=?,seats=? WHERE id=?", (event["code"],event["name"],event["venue"],event["category"],event["starts_at"],event["price"],event["seats"],event_id))
        except Exception as error:
            if "UNIQUE constraint failed" in str(error):
                raise DomainError("Event code must be unique.", 409) from None
            raise
        return self.get_event(event_id)

    def delete_event(self, actor_id: str, event_id: str) -> None:
        self._require_admin(actor_id)
        if not self.get_event(event_id):
            raise DomainError("Event not found.", 404)
        history = self.connection.execute("SELECT COUNT(*) AS count FROM bookings WHERE event_id=?", (event_id,)).fetchone()["count"]
        if history:
            raise DomainError("Events with booking history cannot be deleted.", 409)
        self.connection.execute("DELETE FROM events WHERE id=?", (event_id,))

    def add_seats(self, actor_id: str, event_id: str, seats) -> dict:
        self._require_admin(actor_id)
        if type(seats) is not int or seats < 1:
            raise DomainError("Seats must be a whole number of at least 1.")
        result = self.connection.execute("UPDATE events SET seats=seats+? WHERE id=?", (seats, event_id))
        if not result.rowcount:
            raise DomainError("Event not found.", 404)
        return self.get_event(event_id)

    def list_events(self) -> list[dict]:
        rows = self.connection.execute("SELECT * FROM events WHERE starts_at>? ORDER BY starts_at", (now_iso(),)).fetchall()
        return [event_view(row) for row in rows]

    def search_events(self, *, q=None, name=None, venue=None, category=None, from_date=None, to_date=None, min_price=None, max_price=None) -> list[dict]:
        clauses = ["starts_at > ?"]
        params = [now_iso()]
        def add_like(column, value):
            if value:
                clauses.append(f"{column} LIKE ? COLLATE NOCASE")
                params.append(f"%{value.strip()}%")
        add_like("name", name)
        add_like("venue", venue)
        if q:
            clauses.append("(name LIKE ? COLLATE NOCASE OR venue LIKE ? COLLATE NOCASE OR category LIKE ? COLLATE NOCASE)")
            params.extend([f"%{q.strip()}%"] * 3)
        if category:
            clauses.append("category=? COLLATE NOCASE")
            params.append(category.strip())
        for label, value, operator in (("from", from_date, ">="), ("to", to_date, "<=")):
            if value:
                clauses.append(f"starts_at {operator} ?")
                params.append(normalize_datetime(value))
        for label, value, operator in (("Minimum", min_price, ">="), ("Maximum", max_price, "<=")):
            if value is not None:
                if not isfinite(value) or value < 0:
                    raise DomainError(f"{label} price must be zero or more.")
                clauses.append(f"price {operator} ?")
                params.append(value)
        rows = self.connection.execute(f"SELECT * FROM events WHERE {' AND '.join(clauses)} ORDER BY starts_at", params).fetchall()
        return [event_view(row) for row in rows]

    def book(self, user_id: str, event_id: str, tickets) -> dict:
        if type(tickets) is not int or tickets < 1:
            raise DomainError("Tickets must be a whole number of at least 1.")
        with self.lock:
            self.connection.execute("BEGIN IMMEDIATE")
            try:
                event = self.connection.execute("SELECT * FROM events WHERE id=?", (event_id,)).fetchone()
                if not event:
                    raise DomainError("Event not found.", 404)
                if normalize_datetime(event["starts_at"]) <= now_iso():
                    raise DomainError("This event has already started or passed.", 409)
                if tickets > event["seats"]:
                    raise DomainError(f"Only {event['seats']} seats remain.", 409)
                changed = self.connection.execute("UPDATE events SET seats=seats-? WHERE id=? AND seats>=?", (tickets, event_id, tickets))
                if not changed.rowcount:
                    raise DomainError("There are not enough seats remaining.", 409)
                row = {"id": str(uuid4()), "user_id": user_id, "event_id": event_id, "tickets": tickets, "total_price": event["price"] * tickets, "booked_at": now_iso(), "status": "confirmed"}
                self.connection.execute("INSERT INTO bookings (id,user_id,event_id,tickets,total_price,booked_at,status) VALUES (:id,:user_id,:event_id,:tickets,:total_price,:booked_at,:status)", row)
                self.connection.execute("COMMIT")
            except Exception:
                self.connection.execute("ROLLBACK")
                raise
        return booking_view({**row, "event_name": event["name"], "venue": event["venue"], "starts_at": event["starts_at"]})

    def list_bookings(self, user_id: str) -> list[dict]:
        rows = self.connection.execute("SELECT b.*,e.name AS event_name,e.venue,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.user_id=? ORDER BY b.booked_at DESC", (user_id,)).fetchall()
        return [booking_view(row) for row in rows]

    def cancel(self, user_id: str, booking_id: str) -> dict:
        with self.lock:
            self.connection.execute("BEGIN IMMEDIATE")
            try:
                row = self.connection.execute("SELECT b.*,e.name AS event_name,e.venue,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=?", (booking_id,)).fetchone()
                if not row:
                    raise DomainError("Booking not found.", 404)
                if row["user_id"] != user_id:
                    raise DomainError("Only the person who made this booking can cancel it.", 403)
                if row["status"] == "cancelled":
                    raise DomainError("This booking has already been cancelled.", 409)
                if normalize_datetime(row["starts_at"]) <= now_iso():
                    raise DomainError("Bookings can only be cancelled before the event starts.", 409)
                self.connection.execute("UPDATE bookings SET status='cancelled' WHERE id=?", (booking_id,))
                self.connection.execute("UPDATE events SET seats=seats+? WHERE id=?", (row["tickets"], row["event_id"]))
                self.connection.execute("COMMIT")
            except Exception:
                self.connection.execute("ROLLBACK")
                raise
        return {**booking_view(row), "status": "cancelled"}
