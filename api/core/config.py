"""Read and validate settings when the FastAPI application is created."""

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import dotenv_values


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SECRET = "local-development-secret-change-me"


@dataclass(frozen=True)
class Settings:
    database_path: str
    jwt_secret: str
    admin_emails: frozenset[str]
    web_origins: tuple[str, ...]
    seed_demo_events: bool

    @classmethod
    def load(cls, *, database_path=None, jwt_secret=None, admin_emails=None):
        file_values = dotenv_values(ROOT / ".env")

        def get(name: str, default: str) -> str:
            return os.environ.get(name, file_values.get(name) or default).strip()

        environment = get("APP_ENV", "development").lower()
        if environment not in {"development", "production"}:
            raise ValueError("APP_ENV must be development or production.")

        secret = jwt_secret if jwt_secret is not None else get("JWT_SECRET", DEFAULT_SECRET)
        if not secret:
            raise ValueError("JWT_SECRET cannot be empty.")
        if environment == "production" and (
            len(secret) < 32 or secret in {DEFAULT_SECRET, "replace-this-with-a-long-random-secret"}
        ):
            raise ValueError("Configure a private JWT_SECRET of at least 32 characters in production.")

        path = database_path if database_path is not None else get("DATABASE_PATH", "api/data/events.sqlite")
        if not path:
            raise ValueError("DATABASE_PATH cannot be empty.")
        if path != ":memory:":
            path = str((ROOT / path).resolve())

        origins = tuple(origin.rstrip("/") for origin in _csv(get(
            "WEB_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173",
        )))
        for origin in origins:
            url = urlsplit(origin)
            if (url.scheme not in {"http", "https"} or not url.hostname or
                    url.username is not None or url.path or url.query or url.fragment):
                raise ValueError("WEB_ORIGIN must contain HTTP(S) origins without paths.")

        seed = get("SEED_DEMO_EVENTS", "true" if environment == "development" else "false").lower()
        if seed not in {"true", "false"}:
            raise ValueError("SEED_DEMO_EVENTS must be true or false.")

        emails = admin_emails if admin_emails is not None else _csv(get("ADMIN_EMAILS", ""))
        return cls(
            database_path=path,
            jwt_secret=secret,
            admin_emails=frozenset(email.strip().lower() for email in emails if email.strip()),
            web_origins=origins,
            seed_demo_events=seed == "true" and database_path is None,
        )


def _csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]
