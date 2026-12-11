from datetime import date, datetime, time, timezone

from api.core.errors import DomainError


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime | str) -> datetime:
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00")) if isinstance(value, str) else value
        if not isinstance(parsed, datetime):
            raise ValueError
        return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed.astimezone(timezone.utc)
    except (ValueError, OverflowError):
        raise DomainError("A valid event date and time is required.") from None


def search_boundary(value: str, *, end_of_day: bool = False) -> datetime:
    try:
        day = date.fromisoformat(value)
    except ValueError:
        return as_utc(value)
    return datetime.combine(day, time.max if end_of_day else time.min, tzinfo=timezone.utc)
