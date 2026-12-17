"""Admin console endpoints backed by SQLite."""
from typing import Any, Dict, Optional
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from app.services import db_service

router = APIRouter()


class ShopRequest(BaseModel):
    name: str
    address: str
    city: str = ""
    phone: str = ""
    maps_url: str = ""
    rating: float = 4.2
    category: str = "Electronics"
    lat: Optional[float] = None
    lng: Optional[float] = None
    active: bool = True


class CatalogOverrideRequest(BaseModel):
    name: Optional[str] = None
    price_inr: Optional[float] = None
    price_usd: Optional[float] = None
    rating: Optional[float] = None
    reviews: Optional[int] = None
    stock_qty: Optional[int] = None
    availability: Optional[str] = None


def _require_admin(authorization: Optional[str]) -> Dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Admin authentication required")
    token = authorization.split(" ", 1)[1].strip()
    payload = db_service.decode_access_token(token)
    if not payload or payload.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Administrator privileges required")
    return payload


@router.get("/stats")
async def get_stats(authorization: Optional[str] = Header(default=None)):
    _require_admin(authorization)
    return db_service.get_platform_stats()


@router.get("/users")
async def list_users(authorization: Optional[str] = Header(default=None)):
    _require_admin(authorization)
    return {"users": db_service.list_users_summary()}


@router.get("/shops")
async def list_shops():
    return {"shops": db_service.get_shops(active_only=False)}


@router.post("/shops")
async def create_shop(
    request: ShopRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_admin(authorization)
    shop = db_service.upsert_shop(request.model_dump())
    return {"shop": shop}


@router.put("/shops/{shop_id}")
async def update_shop(
    shop_id: str,
    request: ShopRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_admin(authorization)
    shop = db_service.upsert_shop(request.model_dump(), shop_id=shop_id)
    return {"shop": shop}


@router.delete("/shops/{shop_id}")
async def remove_shop(
    shop_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_admin(authorization)
    if not db_service.delete_shop(shop_id):
        raise HTTPException(status_code=404, detail="Shop not found")
    return {"success": True}


@router.get("/overrides")
async def list_overrides():
    return {"overrides": db_service.get_catalog_overrides()}


@router.put("/overrides/{product_id}")
async def set_override(
    product_id: str,
    request: CatalogOverrideRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_admin(authorization)
    merged = db_service.save_catalog_override(product_id, request.model_dump())
    return {"product_id": product_id, "overrides": merged}


@router.delete("/overrides/{product_id}")
async def reset_override(
    product_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_admin(authorization)
    db_service.delete_catalog_override(product_id)
    return {"success": True}


@router.delete("/overrides")
async def reset_all_overrides(authorization: Optional[str] = Header(default=None)):
    _require_admin(authorization)
    db_service.clear_catalog_overrides()
    return {"success": True}
