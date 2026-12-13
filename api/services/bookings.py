from decimal import Decimal
from math import isfinite
from uuid import uuid4

from api.core.dates import as_utc, utc_now
from api.core.errors import DomainError
from api.services.events import require_event
from api.storage.bookings import BookingRepository
from api.storage.database import transaction
from api.storage.events import EventRepository
from api.storage.users import UserRepository


class BookingService:
    def __init__(self, events: EventRepository, bookings: BookingRepository):
        self.events = events
        self.bookings = bookings

    def book(self, user_id: str, event_id: str, tickets: int, *, expected_price: float | None = None) -> dict:
        if type(tickets) is not int or tickets < 1:
            raise DomainError("Tickets must be a whole number of at least 1.")

        with transaction(self.events.connection):
            if UserRepository(self.events.connection).by_id(user_id) is None:
                raise DomainError("Invalid or expired session. Please sign in again.", 401)
            event = require_event(self.events, event_id)
            now = utc_now()
            if as_utc(event["starts_at"]) <= now:
                raise DomainError("This event has already started or passed.", 409)
            if expected_price is not None and expected_price != event["price"]:
                raise DomainError("The ticket price changed. Review the new total before paying.", 409)
            if tickets > event["seats"] or not self.events.take_seats(event_id, tickets):
                raise DomainError(f"Only {event['seats']} seats remain.", 409)
            # Multiply the decimal price before converting to the existing JSON and SQLite number format.
            total = float(Decimal(str(event["price"])) * tickets)
            if not isfinite(total):
                raise DomainError("The requested booking total is too large.")
            booking = {
                "id": str(uuid4()),
                "user_id": user_id,
                "event_id": event_id,
                "tickets": tickets,
                "total_price": total,
                "booked_at": now.isoformat(),
                "status": "confirmed",
            }
            self.bookings.insert(booking)
            return dict(self.bookings.get(booking["id"]))

    def for_user(self, user_id: str, *, limit: int, offset: int):
        return self.bookings.for_user(user_id, limit=limit, offset=offset)

    def cancel(self, user_id: str, booking_id: str) -> dict:
        with transaction(self.events.connection):
            booking = self.bookings.get_for_user(booking_id, user_id)
            if booking is None:
                raise DomainError("Booking not found.", 404)
            if booking["status"] == "cancelled":
                raise DomainError("This booking has already been cancelled.", 409)
            if as_utc(booking["starts_at"]) <= utc_now():
                raise DomainError("Bookings can only be cancelled before the event starts.", 409)
            if not self.events.return_seats(booking["event_id"], booking["tickets"]):
                raise DomainError("This event cannot hold the returned seats.", 409)
            self.bookings.cancel(booking_id, user_id)
            return {**dict(booking), "status": "cancelled"}
