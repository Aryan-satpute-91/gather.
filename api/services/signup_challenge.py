"""Validate signup challenges against the configured Turnstile widget."""

import httpx

from api.core.config import Settings
from api.core.errors import DomainError


SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def verify_signup_challenge(token: str | None, settings: Settings) -> None:
    if not settings.turnstile_secret:
        if settings.production:
            raise DomainError("Account registration is temporarily unavailable.", 503)
        return
    if not token:
        raise DomainError("Complete the verification before creating an account.")

    try:
        response = httpx.post(SITEVERIFY, data={"secret": settings.turnstile_secret, "response": token}, timeout=5)
        response.raise_for_status()
        result = response.json()
    except (httpx.HTTPError, ValueError):
        raise DomainError("Verification is temporarily unavailable. Please try again.", 503) from None
    if (not isinstance(result, dict) or result.get("success") is not True or result.get("action") != "signup" or
            not isinstance(result.get("hostname"), str) or result["hostname"].lower() not in settings.turnstile_hostnames):
        raise DomainError("Verification failed. Please try the challenge again.")
