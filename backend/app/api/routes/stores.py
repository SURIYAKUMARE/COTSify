from fastapi import APIRouter, HTTPException
from app.models.schemas import NearbyStoreRequest, NearbyStoresResponse
from app.services import maps_service

router = APIRouter()


@router.post("/nearby", response_model=NearbyStoresResponse)
async def get_nearby_stores(request: NearbyStoreRequest):
    """Find nearby electronics stores by coordinates or city name."""
    radius = max(500, min(request.radius_meters, 50000))
    try:
        stores, resolved = await maps_service.find_nearby_stores(
            component_name=request.component_name,
            latitude=request.latitude,
            longitude=request.longitude,
            city=request.city,
            radius_meters=radius,
        )
        return NearbyStoresResponse(
            component_name=request.component_name,
            stores=stores,
            resolved_location=resolved,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Store search failed: {str(e)}")
