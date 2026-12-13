import logging
from typing import Annotated

from fastapi import APIRouter, Path, Query, Response

from api.core.errors import DomainError
from api.http.dependencies import AdminUser, Bookings, CurrentUser, Events, SettingsDependency
from api.http.media import cover_access_valid, with_cover
from api.http.pagination import PageLimit, PageOffset, page_data
from api.http.schemas import AddSeatsRequest, BookingResponse, BookRequest, Envelope, EventCreate, EventResponse, EventUpdate, Page


router = APIRouter(prefix="/events", tags=["events"])
audit_log = logging.getLogger("uvicorn.error.gather.audit")
EventId = Annotated[str, Path(min_length=1, max_length=64)]


@router.get("", response_model=Page[EventResponse])
def list_events(_user: CurrentUser, events: Events, settings: SettingsDependency, limit: PageLimit = 100, offset: PageOffset = 0):
    rows = events.search(limit=limit + 1, offset=offset)
    return page_data(rows, offset, limit, lambda row: with_cover(row, settings.jwt_secret))


@router.get("/search", response_model=Page[EventResponse])
def search_events(
    _user: CurrentUser,
    events: Events,
    settings: SettingsDependency,
    q: str | None = Query(default=None, max_length=200),
    name: str | None = Query(default=None, max_length=200),
    venue: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=48),
    from_date: str | None = Query(default=None, alias="from", max_length=64),
    to_date: str | None = Query(default=None, alias="to", max_length=64),
    min_price: float | None = Query(default=None, alias="minPrice"),
    max_price: float | None = Query(default=None, alias="maxPrice"),
    limit: PageLimit = 100,
    offset: PageOffset = 0,
):
    rows = events.search(
        q=q, name=name, venue=venue, category=category,
        from_date=from_date, to_date=to_date, min_price=min_price, max_price=max_price,
        limit=limit + 1, offset=offset,
    )
    return page_data(rows, offset, limit, lambda row: with_cover(row, settings.jwt_secret))


@router.get("/images/{image_key}", response_class=Response)
def get_event_image(
    image_key: EventId, events: Events, settings: SettingsDependency, access: str = Query(default="", max_length=96),
):
    if not cover_access_valid(image_key, access, settings.jwt_secret):
        raise DomainError("Event image not found.", 404)
    return Response(
        events.get_image(image_key),
        media_type="image/webp",
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


@router.get("/{event_id}", response_model=Envelope[EventResponse])
def get_event(event_id: EventId, _user: CurrentUser, events: Events, settings: SettingsDependency):
    return {"data": with_cover(events.get(event_id), settings.jwt_secret)}


@router.post("", status_code=201, response_model=Envelope[EventResponse])
def create_event(body: EventCreate, admin: AdminUser, events: Events, settings: SettingsDependency):
    event = events.create(body.model_dump())
    audit_log.info("event=event_created actor=%s event_id=%s", admin["id"], event["id"])
    return {"data": with_cover(event, settings.jwt_secret)}


@router.put("/{event_id}", response_model=Envelope[EventResponse])
def update_event(event_id: EventId, body: EventUpdate, admin: AdminUser, events: Events, settings: SettingsDependency):
    event = events.update(event_id, body.model_dump(exclude_unset=True))
    audit_log.info("event=event_updated actor=%s event_id=%s", admin["id"], event["id"])
    return {"data": with_cover(event, settings.jwt_secret)}


@router.delete("/{event_id}", status_code=204)
def delete_event(event_id: EventId, admin: AdminUser, events: Events):
    events.delete(event_id)
    audit_log.info("event=event_deleted actor=%s event_id=%s", admin["id"], event_id)
    return Response(status_code=204)


@router.post("/{event_id}/add-seats", response_model=Envelope[EventResponse])
def add_seats(event_id: EventId, body: AddSeatsRequest, admin: AdminUser, events: Events, settings: SettingsDependency):
    event = events.add_seats(event_id, body.seats)
    audit_log.info("event=event_seats_added actor=%s event_id=%s", admin["id"], event["id"])
    return {"data": with_cover(event, settings.jwt_secret)}


@router.post("/{event_id}/book", status_code=201, response_model=Envelope[BookingResponse])
def book_event(event_id: EventId, body: BookRequest, user: CurrentUser, bookings: Bookings, settings: SettingsDependency):
    booking = bookings.book(user["id"], event_id, body.tickets, expected_price=body.expected_price)
    return {"data": with_cover(booking, settings.jwt_secret, "event_image_key")}
