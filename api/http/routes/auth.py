from fastapi import APIRouter

from api.http.dependencies import Accounts
from api.http.schemas import Envelope, LoginRequest, RegisterRequest, SessionResponse


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=Envelope[SessionResponse])
def register(body: RegisterRequest, accounts: Accounts):
    return {"data": accounts.register(body.name, body.email, body.password)}


@router.post("/login", response_model=Envelope[SessionResponse])
def login(body: LoginRequest, accounts: Accounts):
    return {"data": accounts.login(body.email, body.password)}
