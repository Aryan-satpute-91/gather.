import logging
import time

from fastapi import APIRouter, Request

from api.core.errors import DomainError
from api.http.dependencies import Accounts, CurrentUser, DatabaseConnection
from api.http.limits import ACCOUNT_LIMITS, enforce
from api.http.schemas import DeleteAccountRequest, Envelope, LoginRequest, RegisterRequest, SessionResponse
from api.services.accounts import normalize_email
from api.services.signup_challenge import verify_signup_challenge


router = APIRouter(prefix="/auth", tags=["auth"])
audit_log = logging.getLogger("uvicorn.error.gather.audit")


@router.post("/register", status_code=201, response_model=Envelope[SessionResponse])
def register(body: RegisterRequest, accounts: Accounts, request: Request, connection: DatabaseConnection):
    verify_signup_challenge(body.challenge_token, accounts.settings)
    enforce(request, connection, "email:signup", normalize_email(body.email), ACCOUNT_LIMITS["signup"])
    return {"data": accounts.register(body.name, body.email, body.password)}


@router.post("/login", response_model=Envelope[SessionResponse])
def login(body: LoginRequest, accounts: Accounts, request: Request, connection: DatabaseConnection):
    enforce(request, connection, "email:login", normalize_email(body.email), ACCOUNT_LIMITS["login"])
    try:
        return {"data": accounts.login(body.email, body.password)}
    except DomainError:
        audit_log.info("event=login_failed")
        raise


@router.post("/logout", status_code=204)
def logout(user: CurrentUser, accounts: Accounts):
    accounts.users.revoke_session(user["token_digest"], user["expires_at"], int(time.time()))


@router.delete("/account", status_code=204)
def delete_account(body: DeleteAccountRequest, user: CurrentUser, accounts: Accounts):
    accounts.delete(user["id"], body.password)
    audit_log.info("event=account_deleted")
