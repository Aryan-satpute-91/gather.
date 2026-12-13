"""Password hashing and minimal standards-compliant HS256 JWT helpers."""

import base64
import hashlib
import hmac
import json
import time
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from api.core.errors import DomainError


TOKEN_LIFETIME_SECONDS = 12 * 60 * 60
PASSWORD_HASHER = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
DUMMY_PASSWORD_HASH = PASSWORD_HASHER.hash("unused-login-timing-check")


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _unb64url(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password: str) -> str:
    return PASSWORD_HASHER.hash(password)


def password_needs_rehash(stored: str) -> bool:
    return not stored.startswith("$argon2id$") or PASSWORD_HASHER.check_needs_rehash(stored)


def verify_password(password: str, stored: str) -> bool:
    if stored.startswith("$argon2id$"):
        try:
            return PASSWORD_HASHER.verify(stored, password)
        except (InvalidHashError, VerificationError):
            return False
    try:
        if "$" in stored:
            algorithm, rounds, salt, expected = stored.split("$", 3)
            if algorithm != "pbkdf2_sha256" or rounds != "210000":
                return False
            digest = hashlib.pbkdf2_hmac("sha256", password.encode(), _unb64url(salt), int(rounds))
            return hmac.compare_digest(digest, _unb64url(expected))
        # Migrate hashes from the earlier Node assessment preview on successful login.
        salt, expected = stored.split(":", 1)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120_000)
        return hmac.compare_digest(digest, bytes.fromhex(expected))
    except (ValueError, TypeError):
        return False


def create_access_token(user: dict, secret: str, expires_seconds: int = TOKEN_LIFETIME_SECONDS) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64url(json.dumps({
        "sub": user["id"],
        "jti": uuid4().hex,
        "exp": int(time.time()) + expires_seconds,
    }, separators=(",", ":")).encode())
    message = f"{header}.{payload}".encode("ascii")
    signature = hmac.new(secret.encode(), message, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url(signature)}"


def decode_access_token(token: str, secret: str) -> dict:
    try:
        header, payload, signature = token.split(".")
        expected = hmac.new(secret.encode(), f"{header}.{payload}".encode("ascii"), hashlib.sha256).digest()
        if not hmac.compare_digest(_b64url(expected).encode("ascii"), signature.encode("ascii")):
            raise ValueError("invalid signature")
        header_data = json.loads(_unb64url(header))
        claims = json.loads(_unb64url(payload))
        if not isinstance(header_data, dict) or header_data.get("alg") != "HS256":
            raise ValueError("unsupported algorithm")
        if not isinstance(claims, dict):
            raise ValueError("invalid claims")
        subject = claims.get("sub")
        expires_at = claims.get("exp")
        if not isinstance(subject, str) or not subject or type(expires_at) is not int or expires_at <= time.time():
            raise ValueError("expired token")
        return claims
    except (ValueError, TypeError):
        raise DomainError("Invalid or expired session. Please sign in again.", 401) from None
