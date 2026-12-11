from fastapi import APIRouter

from api.http.routes import auth, bookings, events
from api.http.schemas import Envelope


router = APIRouter(prefix="/api")
router.include_router(auth.router)
router.include_router(events.router)
router.include_router(bookings.router)


@router.get("/health", tags=["health"])
def health() -> Envelope[dict[str, str]]:
    return Envelope(data={"status": "ok"})
