from fastapi import APIRouter

from api.http.dependencies import Bookings, CurrentUser
from api.http.schemas import BookingResponse, Envelope


router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.get("/me", response_model=Envelope[list[BookingResponse]])
def list_bookings(user: CurrentUser, bookings: Bookings):
    return {"data": [dict(row) for row in bookings.for_user(user["id"])]}


@router.post("/{booking_id}/cancel", response_model=Envelope[BookingResponse])
def cancel_booking(booking_id: str, user: CurrentUser, bookings: Bookings):
    return {"data": bookings.cancel(user["id"], booking_id)}
