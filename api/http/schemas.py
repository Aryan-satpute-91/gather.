from typing import Annotated, Generic, TypeVar

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, StrictInt
from pydantic.alias_generators import to_camel

from api.storage.events import SQLITE_MAX_INTEGER


T = TypeVar("T")
Price = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
Seats = Annotated[int, Field(strict=True, ge=0, le=SQLITE_MAX_INTEGER)]


class Envelope(BaseModel, Generic[T]):
    data: T


class LoginRequest(BaseModel):
    email: Annotated[str, Field(max_length=254)]
    password: Annotated[str, Field(max_length=1024)]


class RegisterRequest(LoginRequest):
    name: Annotated[str, Field(max_length=200)]


class EventCreate(BaseModel):
    code: str
    name: str
    venue: str
    category: str
    starts_at: str = Field(validation_alias=AliasChoices("startsAt", "starts_at"))
    price: Price
    seats: Seats
    image: str | None = None


class EventUpdate(BaseModel):
    code: str | None = None
    name: str | None = None
    venue: str | None = None
    category: str | None = None
    starts_at: str | None = Field(default=None, validation_alias=AliasChoices("startsAt", "starts_at"))
    price: Price | None = None
    seats: Seats | None = None
    image: str | None = None


class BookRequest(BaseModel):
    tickets: StrictInt
    expected_price: Price | None = Field(default=None, validation_alias=AliasChoices("expectedPrice", "expected_price"))


class AddSeatsRequest(BaseModel):
    seats: StrictInt


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class UserResponse(ApiModel):
    id: str
    name: str
    email: str
    role: str
    created_at: str


class SessionResponse(ApiModel):
    user: UserResponse
    token: str


class EventResponse(ApiModel):
    id: str
    code: str
    name: str
    venue: str
    category: str
    starts_at: str
    price: float
    seats: int
    created_at: str
    image_key: str | None = None


class BookingResponse(ApiModel):
    id: str
    user_id: str
    event_id: str
    event_name: str
    event_code: str
    event_category: str
    event_image_key: str | None = None
    venue: str
    starts_at: str
    tickets: int
    total_price: float
    booked_at: str
    status: str
