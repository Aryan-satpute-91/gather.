import logging
import sqlite3

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from api.core.errors import DomainError


logger = logging.getLogger(__name__)


def error_response(status: int, message: str, headers=None) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": message}, headers=headers)


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def domain_error(_request: Request, error: DomainError):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else None
        return error_response(error.status, error.message, headers)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request: Request, error: RequestValidationError):
        first = error.errors()[0]
        if first["type"] == "json_invalid":
            return error_response(400, "Request body must contain valid JSON.")
        field = ".".join(str(part) for part in first["loc"][1:])
        message = first["msg"].removeprefix("Value error, ")
        return error_response(400, f"{field}: {message}" if field else message)

    @app.exception_handler(HTTPException)
    async def http_error(_request: Request, error: HTTPException):
        message = error.detail if isinstance(error.detail, str) else "Request could not be completed."
        return error_response(error.status_code, message, error.headers)

    @app.exception_handler(sqlite3.OperationalError)
    async def database_error(request: Request, error: sqlite3.OperationalError):
        code = getattr(error, "sqlite_errorcode", 0) & 0xFF
        if code in (5, 6) or str(error).startswith(("database is locked", "database table is locked")):
            return error_response(503, "The database is busy. Please try again.", {"Retry-After": "1"})
        logger.error("Database error on %s %s", request.method, request.url.path, exc_info=error)
        return error_response(500, "Something went wrong on the server. Please try again.")

    @app.middleware("http")
    async def unexpected_error(request: Request, call_next):
        try:
            return await call_next(request)
        except Exception:
            logger.exception("Unhandled error on %s %s", request.method, request.url.path)
            return error_response(500, "Something went wrong on the server. Please try again.")
