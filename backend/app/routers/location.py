"""
Location API Routes
Geocoding and location-related endpoints
"""
from fastapi import APIRouter, Query, HTTPException
from typing import Optional, List
from ..models.facility import Location
from ..services.geocoding import get_geocoding_service


router = APIRouter(prefix="/location", tags=["location"])


@router.get("/geocode", response_model=Location)
async def geocode_address(
    address: str = Query(..., min_length=2, description="Address or postcode to geocode")
):
    """
    Convert an address or postcode to coordinates
    """
    geocoding_service = get_geocoding_service()
    location = await geocoding_service.geocode(address)
    
    if not location:
        raise HTTPException(
            status_code=404,
            detail="Could not find location for the given address"
        )
    
    return location


@router.get("/reverse", response_model=Location)
async def reverse_geocode(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
):
    """
    Convert coordinates to an address
    """
    geocoding_service = get_geocoding_service()
    location = await geocoding_service.reverse_geocode(latitude, longitude)
    
    if not location:
        raise HTTPException(
            status_code=404,
            detail="Could not find address for the given coordinates"
        )
    
    return location


@router.get("/name")
async def get_location_name(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
):
    """
    Get a human-readable location name (e.g., "Near Newcastle upon Tyne")
    """
    geocoding_service = get_geocoding_service()
    name = await geocoding_service.get_location_name(latitude, longitude)
    
    return {"name": name}


@router.get("/autocomplete", response_model=List[dict])
async def autocomplete_address(
    q: str = Query(..., min_length=2, description="Search query"),
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    limit: int = Query(default=5, ge=1, le=10),
):
    """
    Get address autocomplete suggestions
    """
    geocoding_service = get_geocoding_service()
    suggestions = await geocoding_service.autocomplete_address(
        query=q,
        latitude=latitude,
        longitude=longitude
    )
    
    return suggestions[:limit]


@router.get("/validate-postcode")
async def validate_postcode(
    postcode: str = Query(..., description="UK postcode to validate")
):
    """
    Validate a UK postcode format
    """
    geocoding_service = get_geocoding_service()
    is_valid = geocoding_service.validate_uk_postcode(postcode)
    
    return {
        "postcode": postcode.upper().strip(),
        "is_valid": is_valid
    }
