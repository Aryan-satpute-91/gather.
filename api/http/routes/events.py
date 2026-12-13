from fastapi import APIRouter, Query, Response

from api.http.dependencies import AdminUser, Bookings, CurrentUser, Events
from api.http.schemas import AddSeatsRequest, BookingResponse, BookRequest, Envelope, EventCreate, EventResponse, EventUpdate


router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=Envelope[list[EventResponse]])
def list_events(_user: CurrentUser, events: Events):
    return {"data": [dict(row) for row in events.search()]}


@router.get("/search", response_model=Envelope[list[EventResponse]])
def search_events(
    _user: CurrentUser,
    events: Events,
    q: str | None = None,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    from_date: str | None = Query(default=None, alias="from"),
    to_date: str | None = Query(default=None, alias="to"),
    min_price: float | None = Query(default=None, alias="minPrice"),
    max_price: float | None = Query(default=None, alias="maxPrice"),
):
    rows = events.search(
        q=q, name=name, venue=venue, category=category,
        from_date=from_date, to_date=to_date, min_price=min_price, max_price=max_price,
    )
    return {"data": [dict(row) for row in rows]}


@router.get("/images/{image_key}", response_class=Response)
def get_event_image(image_key: str, events: Events):
    return Response(
        events.get_image(image_key),
        media_type="image/webp",
        headers={"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"},
    )


@router.get("/{event_id}", response_model=Envelope[EventResponse])
def get_event(event_id: str, _user: CurrentUser, events: Events):
    return {"data": events.get(event_id)}


@router.post("", status_code=201, response_model=Envelope[EventResponse])
def create_event(body: EventCreate, _admin: AdminUser, events: Events):
    return {"data": events.create(body.model_dump())}


@router.put("/{event_id}", response_model=Envelope[EventResponse])
def update_event(event_id: str, body: EventUpdate, _admin: AdminUser, events: Events):
    return {"data": events.update(event_id, body.model_dump(exclude_unset=True))}


@router.delete("/{event_id}", status_code=204)
def delete_event(event_id: str, _admin: AdminUser, events: Events):
    events.delete(event_id)
    return Response(status_code=204)


@router.post("/{event_id}/add-seats", response_model=Envelope[EventResponse])
def add_seats(event_id: str, body: AddSeatsRequest, _admin: AdminUser, events: Events):
    return {"data": events.add_seats(event_id, body.seats)}


@router.post("/{event_id}/book", status_code=201, response_model=Envelope[BookingResponse])
def book_event(event_id: str, body: BookRequest, user: CurrentUser, bookings: Bookings):
    return {"data": bookings.book(user["id"], event_id, body.tickets, expected_price=body.expected_price)}
