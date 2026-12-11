"""FastAPI application for the Gather event ticket booking system."""

import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any

from fastapi import Depends, FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import AliasChoices, BaseModel, ConfigDict, Field

from api.database import Database
from api.demo_data import seed_demo_events
from api.security import create_access_token, decode_access_token
from api.service import BookingService, DomainError


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class EventCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime = Field(validation_alias=AliasChoices("startsAt", "starts_at"))
    price: float = Field(ge=0)
    seats: int = Field(ge=0)


class BookRequest(BaseModel):
    tickets: Any


class AddSeatsRequest(BaseModel):
    seats: Any


def create_app(database_path: str | None = None, jwt_secret: str | None = None, admin_emails: set[str] | None = None) -> FastAPI:
    db = Database(database_path)
    if database_path is None:
        seed_demo_events(db)
    service = BookingService(db)
    secret = jwt_secret or os.getenv("JWT_SECRET", "local-development-secret-change-me")
    trusted_admins = {email.strip().lower() for email in (admin_emails if admin_emails is not None else os.getenv("ADMIN_EMAILS", "").split(",")) if email.strip()}
    bearer = HTTPBearer(auto_error=False)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        db.close()

    app = FastAPI(title="Gather Event Booking API", version="1.0.0", lifespan=lifespan)
    app.state.service = service
    app.state.jwt_secret = secret
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[os.getenv("WEB_ORIGIN", "http://localhost:5173")],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(DomainError)
    async def domain_error_handler(_request: Request, error: DomainError):
        return JSONResponse(status_code=error.status, content={"error": error.message})

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_request: Request, error: RequestValidationError):
        first = error.errors()[0]
        message = first.get("msg", "Invalid request.").replace("Value error, ", "")
        return JSONResponse(status_code=400, content={"error": message})

    def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
        if not credentials or credentials.scheme.lower() != "bearer":
            raise DomainError("Sign in to continue.", 401)
        claims = decode_access_token(credentials.credentials, secret)
        user = service.get_user(claims["sub"])
        if not user:
            raise DomainError("Invalid or expired session. Please sign in again.", 401)
        return user

    def admin_user(user: dict = Depends(current_user)) -> dict:
        if user["role"] != "admin":
            raise DomainError("Administrator access is required.", 403)
        return user

    @app.get("/api/health")
    def health():
        return {"data": {"status": "ok"}}

    @app.post("/api/auth/register", status_code=201)
    def register(body: RegisterRequest):
        role = "admin" if body.email.strip().lower() in trusted_admins else "user"
        user = service.register(body.name, body.email, body.password, role)
        return {"data": {"user": user, "token": create_access_token(user, secret)}}

    @app.post("/api/auth/login")
    def login(body: LoginRequest):
        user = service.login(body.email, body.password)
        return {"data": {"user": user, "token": create_access_token(user, secret)}}

    @app.get("/api/events/search")
    def search_events(
        _user: dict = Depends(current_user),
        q: str | None = None,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        from_date: str | None = Query(default=None, alias="from"),
        to_date: str | None = Query(default=None, alias="to"),
        min_price: float | None = Query(default=None, alias="minPrice"),
        max_price: float | None = Query(default=None, alias="maxPrice"),
    ):
        return {"data": service.search_events(q=q, name=name, venue=venue, category=category, from_date=from_date, to_date=to_date, min_price=min_price, max_price=max_price)}

    @app.get("/api/events")
    def list_events(_user: dict = Depends(current_user)):
        return {"data": service.list_events()}

    @app.post("/api/events", status_code=201)
    def create_event(body: EventCreate, user: dict = Depends(admin_user)):
        return {"data": service.create_event(user["id"], body.model_dump(by_alias=True))}

    @app.put("/api/events/{event_id}")
    def update_event(event_id: str, body: dict[str, Any], user: dict = Depends(admin_user)):
        return {"data": service.update_event(user["id"], event_id, body)}

    @app.delete("/api/events/{event_id}", status_code=204)
    def delete_event(event_id: str, user: dict = Depends(admin_user)):
        service.delete_event(user["id"], event_id)
        return None

    @app.post("/api/events/{event_id}/add-seats")
    def add_seats(event_id: str, body: AddSeatsRequest, user: dict = Depends(admin_user)):
        return {"data": service.add_seats(user["id"], event_id, body.seats)}

    @app.post("/api/events/{event_id}/book", status_code=201)
    def book(event_id: str, body: BookRequest, user: dict = Depends(current_user)):
        return {"data": service.book(user["id"], event_id, body.tickets)}

    @app.get("/api/bookings/me")
    def my_bookings(user: dict = Depends(current_user)):
        return {"data": service.list_bookings(user["id"])}

    @app.post("/api/bookings/{booking_id}/cancel")
    def cancel_booking(booking_id: str, user: dict = Depends(current_user)):
        return {"data": service.cancel(user["id"], booking_id)}

    return app


app = create_app()
