from uuid import uuid4

from api.core.config import Settings
from api.core.dates import utc_now
from api.core.errors import DomainError
from api.core.security import create_access_token, hash_password, verify_password
from api.storage.users import UserRepository


def normalize_email(email: str) -> str:
    return email.strip().lower()


class AccountService:
    def __init__(self, users: UserRepository, settings: Settings):
        self.users = users
        self.settings = settings

    def register(self, name: str, email: str, password: str) -> dict:
        name = name.strip()
        email = normalize_email(email)
        if len(name) < 2:
            raise DomainError("Name must be at least 2 characters.")
        local, separator, domain = email.partition("@")
        if not local or not separator or "." not in domain or "@" in domain or any(ch.isspace() for ch in email):
            raise DomainError("Enter a valid email address.")
        if len(password) < 8:
            raise DomainError("Password must be at least 8 characters.")

        user = {
            "id": str(uuid4()),
            "name": name,
            "email": email,
            "password_hash": hash_password(password),
            "role": "admin" if email in self.settings.admin_emails else "user",
            "created_at": utc_now().isoformat(),
        }
        if not self.users.insert(user):
            raise DomainError("An account with this email already exists.", 409)
        return self.session(user)

    def login(self, email: str, password: str) -> dict:
        user = self.users.by_email(normalize_email(email))
        if user is None or not verify_password(password, user["password_hash"]):
            raise DomainError("Email or password is incorrect.", 401)
        if "$" not in user["password_hash"]:
            self.users.update_password(user["id"], user["password_hash"], hash_password(password))
        return self.session(user)

    def session(self, user) -> dict:
        public_user = dict(user)
        public_user.pop("password_hash", None)
        return {"user": public_user, "token": create_access_token(public_user, self.settings.jwt_secret)}
