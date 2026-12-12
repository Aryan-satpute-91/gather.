"""Validate and resize raster event covers before storing them."""

from base64 import b64decode
from binascii import Error as Base64Error
from io import BytesIO

from PIL import Image, ImageOps

from api.core.errors import DomainError


MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_ENCODED_LENGTH = 4 * ((MAX_IMAGE_BYTES + 2) // 3)
MAX_IMAGE_PIXELS = 24_000_000
MAX_COVER_SIZE = (1600, 1600)


def prepare_event_image(encoded: str) -> bytes:
    if len(encoded) > MAX_ENCODED_LENGTH:
        raise DomainError("Event images must be 5 MB or smaller.", 413)
    try:
        data = b64decode(encoded, validate=True)
    except (Base64Error, ValueError) as error:
        raise DomainError("The event image could not be read.") from error
    if len(data) > MAX_IMAGE_BYTES:
        raise DomainError("Event images must be 5 MB or smaller.", 413)

    try:
        with Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as source:
            if source.width * source.height > MAX_IMAGE_PIXELS:
                raise DomainError("Event images must be 24 megapixels or smaller.", 413)
            ImageOps.exif_transpose(source, in_place=True)
            source.thumbnail(MAX_COVER_SIZE)
            mode = "RGBA" if source.has_transparency_data else "RGB"
            with source.convert(mode) as cover, BytesIO() as output:
                cover.save(output, format="WebP", quality=83)
                return output.getvalue()
    except Image.DecompressionBombError as error:
        raise DomainError("Event images must be 24 megapixels or smaller.", 413) from error
    except (OSError, SyntaxError, ValueError) as error:
        raise DomainError("Choose a valid JPG, PNG, or WebP image.") from error
