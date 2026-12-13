from math import isfinite
from uuid import uuid4

from api.core.dates import as_utc, search_boundary, utc_now
from api.core.errors import DomainError
from api.services.event_images import prepare_event_image
from api.storage.bookings import BookingRepository
from api.storage.database import transaction
from api.storage.events import EventRepository, SQLITE_MAX_INTEGER


def require_event(events: EventRepository, event_id: str):
    event = events.get(event_id)
    if event is None:
        raise DomainError("Event not found.", 404)
    return event


def event_fields(values: dict) -> dict:
    fields = {}
    for key in ("code", "name", "venue", "category"):
        value = values.get(key)
        if not isinstance(value, str) or not value.strip():
            raise DomainError(f"{key.capitalize()} is required.")
        fields[key] = value.strip()

    price = values.get("price")
    seats = values.get("seats")
    if price is None or not isfinite(price) or price < 0:
        raise DomainError("Ticket price must be zero or more.")
    if type(seats) is not int or not 0 <= seats <= SQLITE_MAX_INTEGER:
        raise DomainError("Seats must be a whole number within the supported range.")

    return {**fields, "starts_at": as_utc(values.get("starts_at")).isoformat(), "price": price, "seats": seats}


class EventService:
    def __init__(self, events: EventRepository, bookings: BookingRepository):
        self.events = events
        self.bookings = bookings

    def get(self, event_id: str) -> dict:
        return dict(require_event(self.events, event_id))

    def get_image(self, image_key: str) -> bytes:
        content = self.events.get_image(image_key)
        if content is None:
            raise DomainError("Event image not found.", 404)
        return content

    def search(
        self, *, limit, offset, q=None, name=None, venue=None, category=None,
        from_date=None, to_date=None, min_price=None, max_price=None,
    ):
        lower_date = search_boundary(from_date) if from_date else None
        upper_date = search_boundary(to_date, end_of_day=True) if to_date else None
        if lower_date and upper_date and lower_date > upper_date:
            raise DomainError("The from date cannot be after the to date.")
        for label, price in (("Minimum", min_price), ("Maximum", max_price)):
            if price is not None and (not isfinite(price) or price < 0):
                raise DomainError(f"{label} price must be zero or more.")
        if min_price is not None and max_price is not None and min_price > max_price:
            raise DomainError("Minimum price cannot be higher than maximum price.")

        return self.events.search(
            after=utc_now().isoformat(),
            limit=limit, offset=offset,
            query=(q or "").strip(),
            name=(name or "").strip(),
            venue=(venue or "").strip(),
            category=(category or "").strip(),
            from_date=lower_date.isoformat() if lower_date else None,
            to_date=upper_date.isoformat() if upper_date else None,
            min_price=min_price,
            max_price=max_price,
        )

    def create(self, values: dict) -> dict:
        event = {"id": str(uuid4()), **event_fields(values), "created_at": utc_now().isoformat()}
        image = prepare_event_image(values["image"]) if values.get("image") is not None else None
        with transaction(self.events.connection):
            if not self.events.insert(event):
                raise DomainError("Event code must be unique.", 409, code="event_code_taken")
            if image is not None:
                event["image_key"] = self._save_image(event["id"], image)
        return event

    def update(self, event_id: str, updates: dict) -> dict:
        image = prepare_event_image(updates["image"]) if updates.get("image") is not None else None
        with transaction(self.events.connection):
            current = dict(require_event(self.events, event_id))
            event = {**current, **event_fields({**current, **updates})}
            if event["seats"] != current["seats"]:
                booked = self.bookings.confirmed_tickets(event_id)
                if event["seats"] < booked:
                    raise DomainError(f"Available seats cannot be lower than {booked}, the number already booked.", 409)
            if not self.events.update(event):
                raise DomainError("Event code must be unique.", 409, code="event_code_taken")
            if image is not None:
                event["image_key"] = self._save_image(event_id, image)
            elif "image" in updates:
                self.events.remove_image(event_id)
                event["image_key"] = None
            return event

    def _save_image(self, event_id: str, image: bytes) -> str:
        image_key = uuid4().hex
        self.events.set_image(event_id, image_key, image)
        return image_key

    def delete(self, event_id: str) -> None:
        with transaction(self.events.connection):
            require_event(self.events, event_id)
            if self.bookings.has_history(event_id):
                raise DomainError("Events with booking history cannot be deleted.", 409)
            self.events.delete(event_id)

    def add_seats(self, event_id: str, seats: int) -> dict:
        if type(seats) is not int or not 1 <= seats <= SQLITE_MAX_INTEGER:
            raise DomainError("Seats must be a whole number of at least 1 within the supported range.")
        with transaction(self.events.connection):
            event = dict(require_event(self.events, event_id))
            if not self.events.return_seats(event_id, seats):
                raise DomainError("This event cannot hold that many seats.", 409)
            return {**event, "seats": event["seats"] + seats}
