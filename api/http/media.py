"""Issue limited-time access to raster covers for authorized readers."""

import hashlib
import hmac
import time


COVER_ACCESS_SECONDS = 900


def _sign(key: str, expires: str, secret: str) -> str:
    return hmac.new(secret.encode(), f"event-cover:{key}:{expires}".encode(), hashlib.sha256).hexdigest()


def with_cover(row, secret: str, key_field: str = "image_key") -> dict:
    data = dict(row)
    if key := data.get(key_field):
        expires = str(int(time.time()) + COVER_ACCESS_SECONDS)
        data[key_field.removesuffix("_key") + "_access"] = f"{expires}.{_sign(key, expires, secret)}"
    return data


def cover_access_valid(key: str, access: str, secret: str) -> bool:
    expires, separator, signature = access.partition(".")
    if not separator or not expires.isascii() or not expires.isdecimal() or len(expires) > 12 or not signature.isascii():
        return False
    now = int(time.time())
    return now < int(expires) <= now + COVER_ACCESS_SECONDS and hmac.compare_digest(_sign(key, expires, secret), signature)
