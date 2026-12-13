"""Bound request bodies and share rate limits across local API workers."""

import hashlib
import hmac
import time

from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers

from api.http.errors import error_response
from api.services.event_images import MAX_ENCODED_LENGTH
from api.storage.database import transaction


IP_LIMITS = {
    "login": (30, 300),
    "signup": (12, 900),
    "browse": (240, 60),
    "cover": (300, 60),
    "booking": (60, 300),
    "manage": (40, 300),
    "account": (30, 300),
}
USER_LIMITS = {"browse": (180, 60), "booking": (30, 300), "manage": (20, 300), "account": (12, 300)}
ACCOUNT_LIMITS = {"login": (8, 300), "signup": (4, 900)}
SMALL_BODY = 16 * 1024
IMAGE_BODY = MAX_ENCODED_LENGTH + SMALL_BODY


def request_group(method: str, path: str) -> str | None:
    if method == "POST" and path in {"/api/auth/login", "/api/auth/register"}:
        return "login" if path.endswith("/login") else "signup"
    if method in {"POST", "DELETE"} and path in {"/api/auth/logout", "/api/auth/account"}:
        return "account"
    if path == "/api/bookings" or path.startswith("/api/bookings/"):
        return "browse" if method == "GET" else "booking"
    if path == "/api/events" or path.startswith("/api/events/"):
        if method == "GET":
            return "cover" if path.startswith("/api/events/images/") else "browse"
        return "booking" if path.endswith("/book") else "manage"
    return None


def consume(connection, secret: str, kind: str, identity: str, limit: tuple[int, int]) -> int:
    maximum, seconds = limit
    now = int(time.time())
    expiry = (now // seconds + 1) * seconds
    bucket = hmac.new(secret.encode(), f"limit:{kind}:{identity}".encode(), hashlib.sha256).hexdigest()
    with transaction(connection):
        connection.execute("DELETE FROM request_limits WHERE expires_at <= ?", (now,))
        accepted = connection.execute(
            """INSERT INTO request_limits (bucket, hits, expires_at) VALUES (?, 1, ?)
               ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1
               WHERE hits < ?""",
            (bucket, expiry, maximum),
        ).rowcount
    return 0 if accepted else expiry - now


def enforce(request: Request, connection, kind: str, identity: str, limit: tuple[int, int]) -> None:
    retry = consume(connection, request.app.state.settings.jwt_secret, kind, identity, limit)
    if retry:
        raise HTTPException(429, "Too many requests. Please try again later.", {"Retry-After": str(retry)})


class RequestGuards:
    def __init__(self, app, database, secret):
        self.app = app
        self.database = database
        self.secret = secret

    def consume_ip(self, group: str, host: str) -> int:
        with self.database.connect() as connection:
            return consume(connection, self.secret, f"ip:{group}", host, IP_LIMITS[group])

    async def __call__(self, scope, receive, send):
        method = scope.get("method")
        if scope["type"] != "http" or method == "OPTIONS":
            return await self.app(scope, receive, send)

        path = scope["path"].rstrip("/")
        group = request_group(method, path)
        if group:
            # The ASGI server resolves proxy addresses from its trusted peers.
            host = scope["client"][0] if scope.get("client") else "unknown"
            retry = await run_in_threadpool(self.consume_ip, group, host)
            if retry:
                response = error_response(429, "Too many requests. Please try again later.", {"Retry-After": str(retry)})
                return await response(scope, receive, send)

        if method not in {"POST", "PUT", "PATCH", "DELETE"}:
            return await self.app(scope, receive, send)

        upload = (method == "POST" and path == "/api/events") or (method == "PUT" and path.startswith("/api/events/"))
        maximum = IMAGE_BODY if upload else SMALL_BODY
        content_length = Headers(scope=scope).get("content-length")
        if content_length is not None:
            if not content_length.isascii() or not content_length.isdecimal():
                return await error_response(400, "Invalid content length.")(scope, receive, send)
            length = content_length.lstrip("0") or "0"
            if len(length) > len(str(maximum)) or int(length) > maximum:
                return await error_response(413, "Request body is too large.")(scope, receive, send)

        received = 0

        async def bounded_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > maximum:
                    raise HTTPException(413, "Request body is too large.")
            return message

        return await self.app(scope, bounded_receive, send)
