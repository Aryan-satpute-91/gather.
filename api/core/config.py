"""Read and validate settings when the FastAPI application is created."""

import os
from dataclasses import dataclass
from pathlib import Path
from secrets import token_urlsafe
from urllib.parse import urlsplit

from dotenv import dotenv_values


ROOT = Path(__file__).resolve().parents[2]
DEVELOPMENT_SECRET = token_urlsafe(48)
EXAMPLE_SECRETS = {"local-development-secret-change-me", "replace-this-with-a-long-random-secret"}


@dataclass(frozen=True)
class Settings:
    database_path: str
    jwt_secret: str
    web_origins: tuple[str, ...]
    seed_demo_events: bool
    production: bool
    turnstile_secret: str
    turnstile_hostnames: frozenset[str]

    @classmethod
    def load(cls, *, database_path=None, jwt_secret=None):
        file_values = dotenv_values(ROOT / ".env")

        def get(name: str, default: str) -> str:
            return os.environ.get(name, file_values.get(name) or default).strip()

        environment = get("APP_ENV", "development").lower()
        if environment not in {"development", "production"}:
            raise ValueError("APP_ENV must be development or production.")

        production = environment == "production"
        secret = jwt_secret if jwt_secret is not None else get("JWT_SECRET", "")
        if production and (len(secret) < 32 or secret in EXAMPLE_SECRETS):
            raise ValueError("Configure a private JWT_SECRET of at least 32 characters in production.")
        if not secret or secret in EXAMPLE_SECRETS:
            secret = DEVELOPMENT_SECRET

        path = database_path if database_path is not None else get("DATABASE_PATH", "api/data/events.sqlite")
        if not path:
            raise ValueError("DATABASE_PATH cannot be empty.")
        if path != ":memory:":
            path = str((ROOT / path).resolve())

        origins = tuple(origin.rstrip("/") for origin in _csv(get(
            "WEB_ORIGIN", "" if production else "http://localhost:5173,http://127.0.0.1:5173",
        )))
        for origin in origins:
            url = urlsplit(origin)
            if (url.scheme not in ({"https"} if production else {"http", "https"}) or
                    not url.hostname or "*" in url.netloc or
                    url.username is not None or url.path or url.query or url.fragment):
                raise ValueError("WEB_ORIGIN must contain exact origins without paths, using HTTPS in production.")

        seed = get("SEED_DEMO_EVENTS", "true" if environment == "development" else "false").lower()
        if seed not in {"true", "false"}:
            raise ValueError("SEED_DEMO_EVENTS must be true or false.")

        turnstile_secret = get("TURNSTILE_SECRET_KEY", "")
        turnstile_hostnames = frozenset(_csv(get("TURNSTILE_HOSTNAMES", "").lower()))
        if turnstile_secret and not turnstile_hostnames:
            raise ValueError("Configure TURNSTILE_HOSTNAMES when enabling signup verification.")

        return cls(
            database_path=path,
            jwt_secret=secret,
            web_origins=origins,
            seed_demo_events=not production and seed == "true" and database_path is None,
            production=production,
            turnstile_secret=turnstile_secret,
            turnstile_hostnames=turnstile_hostnames,
        )


def _csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]
