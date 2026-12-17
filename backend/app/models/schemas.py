import re
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, field_validator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _validate_email_str(v: str) -> str:
    val = v.strip().lower()
    if not _EMAIL_RE.match(val):
        raise ValueError("Please enter a valid email address")
    return val


# ── Auth ──────────────────────────────────────────────────────────────────────
class SignUpRequest(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email_str(v)


class SignInRequest(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email_str(v)


class GuestRequest(BaseModel):
    full_name: Optional[str] = "Guest Builder"


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None


class ResetPasswordRequest(BaseModel):
    email: str
    new_password: str

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return _validate_email_str(v)


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str = "user"
    avatar_url: Optional[str] = None
    provider: str = "local"


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    full_name: Optional[str] = None
    role: str = "user"
    user: Optional[UserOut] = None


# ── Analysis ──────────────────────────────────────────────────────────────────
class AnalyzeRequest(BaseModel):
    project_title: str
    user_id: Optional[str] = None


class Component(BaseModel):
    name: str
    category: str          # "hardware" | "software"
    description: str
    quantity: Optional[int] = 1
    search_query: str      # optimised query for product search
    estimated_price_inr: Optional[float] = None
    pinout_hint: Optional[str] = None


class AnalyzeResponse(BaseModel):
    project_title: str
    summary: str
    hardware: List[Component]
    software: List[Component]
    wiring_guide: List[str] = []
    starter_code: Optional[str] = None
    difficulty: Optional[str] = None
    source: str = "engine"


# ── Stores ────────────────────────────────────────────────────────────────────
class NearbyStoreRequest(BaseModel):
    component_name: str = "electronics store"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    city: Optional[str] = None
    radius_meters: int = 15000


class StoreResult(BaseModel):
    place_id: str
    name: str
    address: str
    rating: Optional[float] = None
    total_ratings: Optional[int] = None
    distance_km: Optional[float] = None
    open_now: Optional[bool] = None
    maps_url: str
    lat: float
    lng: float
    phone: Optional[str] = None
    source: Optional[str] = "osm"


class NearbyStoresResponse(BaseModel):
    component_name: str
    stores: List[StoreResult]
    resolved_location: Optional[str] = None


# ── Online Products ───────────────────────────────────────────────────────────
class OnlineProduct(BaseModel):
    platform: str
    name: str
    price: Optional[float] = None
    currency: str = "INR"
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    url: str
    image_url: Optional[str] = None
    availability: str = "unknown"   # "in_stock" | "out_of_stock" | "unknown"


class OnlineSearchRequest(BaseModel):
    component_name: str
    search_query: str


class OnlineSearchResponse(BaseModel):
    component_name: str
    products: List[OnlineProduct]


# ── Compare ───────────────────────────────────────────────────────────────────
class CompareRequest(BaseModel):
    component_name: str
    search_query: str


class PriceComparison(BaseModel):
    component_name: str
    products: List[OnlineProduct]
    lowest_price: Optional[OnlineProduct] = None
    best_rated: Optional[OnlineProduct] = None


# ── Projects ──────────────────────────────────────────────────────────────────
class SaveProjectRequest(BaseModel):
    user_id: str
    project_title: str
    analysis: Dict[str, Any]
    bookmarked_components: Optional[List[str]] = []
    status: Optional[str] = "planning"
    notes: Optional[str] = ""
    estimated_cost: Optional[float] = None


class UpdateProjectRequest(BaseModel):
    user_id: str
    status: Optional[str] = None
    notes: Optional[str] = None
    analysis: Optional[Dict[str, Any]] = None
    bookmarked_components: Optional[List[str]] = None
    estimated_cost: Optional[float] = None


class ProjectRecord(BaseModel):
    id: str
    user_id: str
    project_title: str
    analysis: Dict[str, Any]
    bookmarked_components: List[str]
    status: str = "planning"
    notes: str = ""
    estimated_cost: Optional[float] = None
    created_at: datetime
