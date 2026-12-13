from uuid import uuid4

from api.core.config import Settings
from api.core.dates import utc_now
from api.core.errors import DomainError
from api.core.security import DUMMY_PASSWORD_HASH, create_access_token, hash_password, password_needs_rehash, verify_password
from api.storage.users import UserRepository
from api.storage.bookings import BookingRepository
from api.storage.database import transaction
from api.storage.events import EventRepository


def normalize_email(email: str) -> str:
    return email.strip().lower()


class AccountService:
    def __init__(self, users: UserRepository, settings: Settings):
        self.users = users
        self.settings = settings

    def register(self, name: str, email: str, password: str) -> dict:
        return self.session(self._create(name, email, password, "user"))

    def provision_admin(self, name: str, email: str, password: str) -> dict:
        user = self._create(name, email, password, "admin")
        user.pop("password_hash")
        return user

    def _create(self, name: str, email: str, password: str, role: str) -> dict:
        name = name.strip()
        email = normalize_email(email)
        if not 2 <= len(name) <= 200:
            raise DomainError("Name must be between 2 and 200 characters.")
        local, separator, domain = email.partition("@")
        if len(email) > 254 or not local or not separator or "." not in domain or "@" in domain or any(ch.isspace() for ch in email):
            raise DomainError("Enter a valid email address.")
        if not 8 <= len(password) <= 1024:
            raise DomainError("Password must be between 8 and 1024 characters.")

        user = {
            "id": str(uuid4()),
            "name": name,
            "email": email,
            "password_hash": hash_password(password),
            "role": role,
            "created_at": utc_now().isoformat(),
        }
        if not self.users.insert(user):
            raise DomainError("An account with this email already exists.", 409)
        return user

    def login(self, email: str, password: str) -> dict:
        user = self.users.by_email(normalize_email(email))
        stored = user["password_hash"] if user is not None else DUMMY_PASSWORD_HASH
        if not verify_password(password, stored) or user is None:
            raise DomainError("Email or password is incorrect.", 401)
        if password_needs_rehash(stored):
            self.users.update_password(user["id"], stored, hash_password(password))
        return self.session(user)

    def delete(self, user_id: str, password: str) -> None:
        user = self.users.by_id(user_id)
        if user is None or not verify_password(password, user["password_hash"]):
            raise DomainError("Enter your current password to delete your account.", 403)

        connection = self.users.connection
        bookings = BookingRepository(connection)
        events = EventRepository(connection)
        with transaction(connection):
            for booking in bookings.upcoming_for_user(user_id, utc_now().isoformat()):
                if not events.return_seats(booking["event_id"], booking["tickets"]):
                    raise DomainError("We couldn’t return your reserved seats. Please contact support.", 409)
            bookings.delete_for_user(user_id)
            self.users.delete(user_id)

    def session(self, user) -> dict:
        public_user = dict(user)
        public_user.pop("password_hash", None)
        return {"user": public_user, "token": create_access_token(public_user, self.settings.jwt_secret)}
