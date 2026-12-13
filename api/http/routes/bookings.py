from typing import Annotated

from fastapi import APIRouter, Path

from api.http.dependencies import Bookings, CurrentUser, SettingsDependency
from api.http.media import with_cover
from api.http.pagination import PageLimit, PageOffset, page_data
from api.http.schemas import BookingResponse, Envelope, Page


router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.get("/me", response_model=Page[BookingResponse])
def list_bookings(
    user: CurrentUser, bookings: Bookings, settings: SettingsDependency, limit: PageLimit = 100, offset: PageOffset = 0,
):
    rows = bookings.for_user(user["id"], limit=limit + 1, offset=offset)
    return page_data(rows, offset, limit, lambda row: with_cover(row, settings.jwt_secret, "event_image_key"))


@router.post("/{booking_id}/cancel", response_model=Envelope[BookingResponse])
def cancel_booking(
    booking_id: Annotated[str, Path(min_length=1, max_length=64)],
    user: CurrentUser, bookings: Bookings, settings: SettingsDependency,
):
    return {"data": with_cover(bookings.cancel(user["id"], booking_id), settings.jwt_secret, "event_image_key")}
