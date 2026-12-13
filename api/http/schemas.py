from typing import Annotated, Generic, TypeVar

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, StrictInt
from pydantic.alias_generators import to_camel

from api.storage.events import SQLITE_MAX_INTEGER


T = TypeVar("T")
Price = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
Seats = Annotated[int, Field(strict=True, ge=0, le=SQLITE_MAX_INTEGER)]
Password = Annotated[str, Field(min_length=1, max_length=1024)]
EventCode = Annotated[str, Field(min_length=1, max_length=48)]
EventLabel = Annotated[str, Field(min_length=1, max_length=200)]
EventCategory = Annotated[str, Field(min_length=1, max_length=48)]
EventTime = Annotated[str, Field(min_length=1, max_length=64)]


class Envelope(BaseModel, Generic[T]):
    data: T


class Page(BaseModel, Generic[T]):
    data: list[T]
    next_offset: int | None = Field(serialization_alias="nextOffset")


class LoginRequest(BaseModel):
    email: Annotated[str, Field(min_length=1, max_length=254)]
    password: Password


class RegisterRequest(LoginRequest):
    name: Annotated[str, Field(min_length=2, max_length=200)]
    challenge_token: Annotated[str, Field(max_length=2048)] | None = Field(default=None, validation_alias="challengeToken")


class DeleteAccountRequest(BaseModel):
    password: Password


class EventCreate(BaseModel):
    code: EventCode
    name: EventLabel
    venue: EventLabel
    category: EventCategory
    starts_at: EventTime = Field(validation_alias=AliasChoices("startsAt", "starts_at"))
    price: Price
    seats: Seats
    image: str | None = None


class EventUpdate(BaseModel):
    code: EventCode | None = None
    name: EventLabel | None = None
    venue: EventLabel | None = None
    category: EventCategory | None = None
    starts_at: EventTime | None = Field(default=None, validation_alias=AliasChoices("startsAt", "starts_at"))
    price: Price | None = None
    seats: Seats | None = None
    image: str | None = None


class BookRequest(BaseModel):
    tickets: Annotated[StrictInt, Field(ge=1, le=SQLITE_MAX_INTEGER)]
    expected_price: Price | None = Field(default=None, validation_alias=AliasChoices("expectedPrice", "expected_price"))


class AddSeatsRequest(BaseModel):
    seats: Annotated[StrictInt, Field(ge=1, le=SQLITE_MAX_INTEGER)]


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
    image_access: str | None = None


class BookingResponse(ApiModel):
    id: str
    user_id: str
    event_id: str
    event_name: str
    event_code: str
    event_category: str
    event_image_key: str | None = None
    event_image_access: str | None = None
    venue: str
    starts_at: str
    tickets: int
    total_price: float
    booked_at: str
    status: str
