from sqlite3 import Connection
from typing import Annotated
from hashlib import sha256

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from api.core.config import Settings
from api.core.errors import DomainError
from api.core.security import decode_access_token
from api.http.limits import USER_LIMITS, enforce, request_group
from api.services.accounts import AccountService
from api.services.bookings import BookingService
from api.services.events import EventService
from api.storage.bookings import BookingRepository
from api.storage.events import EventRepository
from api.storage.users import UserRepository


bearer = HTTPBearer(auto_error=False)


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_connection(request: Request):
    with request.app.state.database.connect() as connection:
        yield connection


SettingsDependency = Annotated[Settings, Depends(get_settings)]
DatabaseConnection = Annotated[Connection, Depends(get_connection)]


def current_user(
    request: Request,
    settings: SettingsDependency,
    connection: DatabaseConnection,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict:
    if credentials is None:
        raise DomainError("Sign in to continue.", 401)
    token = credentials.credentials
    claims = decode_access_token(token, settings.jwt_secret)
    digest = sha256(token.encode("ascii")).hexdigest()
    users = UserRepository(connection)
    user = users.by_id(claims["sub"])
    if user is None or users.session_revoked(digest):
        raise DomainError("Invalid or expired session. Please sign in again.", 401)
    group = request_group(request.method, request.url.path.rstrip("/"))
    if group in USER_LIMITS:
        enforce(request, connection, f"user:{group}", user["id"], USER_LIMITS[group])
    return {"id": user["id"], "role": user["role"], "token_digest": digest, "expires_at": claims["exp"]}


CurrentUser = Annotated[dict, Depends(current_user)]


def require_admin(user: CurrentUser) -> dict:
    if user["role"] != "admin":
        raise DomainError("Administrator access is required.", 403)
    return user


AdminUser = Annotated[dict, Depends(require_admin)]


def accounts(connection: DatabaseConnection, settings: SettingsDependency) -> AccountService:
    return AccountService(UserRepository(connection), settings)


def events(connection: DatabaseConnection) -> EventService:
    return EventService(EventRepository(connection), BookingRepository(connection))


def bookings(connection: DatabaseConnection) -> BookingService:
    return BookingService(EventRepository(connection), BookingRepository(connection))


Accounts = Annotated[AccountService, Depends(accounts)]
Events = Annotated[EventService, Depends(events)]
Bookings = Annotated[BookingService, Depends(bookings)]
