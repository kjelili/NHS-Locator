"""
Favorites API Routes
User favorites management (stored client-side, API for validation/enrichment)
"""
from fastapi import APIRouter, HTTPException, Body
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
from ..models.facility import Facility, FacilityDetails
from ..services.nhs_api import get_nhs_service
from ..services.google_places import get_google_places_service


router = APIRouter(prefix="/favorites", tags=["favorites"])


class FavoriteRequest(BaseModel):
    """Request to validate/enrich a favorite"""
    facility_id: str
    facility_name: Optional[str] = None


class FavoriteResponse(BaseModel):
    """Response with enriched favorite data"""
    facility_id: str
    facility_name: str
    facility_type: str
    is_valid: bool
    location: Optional[dict] = None
    phone: Optional[str] = None
    last_verified: datetime


@router.post("/validate", response_model=FavoriteResponse)
async def validate_favorite(favorite: FavoriteRequest):
    """
    Validate and enrich a favorite facility
    Checks if the facility still exists and returns current details
    """
    nhs_service = get_nhs_service()
    google_service = get_google_places_service()
    
    # Try to fetch facility details
    details = None
    is_valid = False
    
    # Try NHS API first
    details = await nhs_service.get_facility_details(favorite.facility_id)
    
    if details:
        is_valid = True
    elif favorite.facility_id.startswith("ChI"):
        # Try Google Places
        google_data = await google_service.get_place_details(favorite.facility_id)
        if google_data:
            is_valid = True
            details = FacilityDetails(
                id=favorite.facility_id,
                name=google_data.get("name", favorite.facility_name or "Unknown"),
                type="gp_surgery",  # Default
                location={
                    "latitude": google_data.get("geometry", {}).get("location", {}).get("lat"),
                    "longitude": google_data.get("geometry", {}).get("location", {}).get("lng"),
                    "formatted_address": google_data.get("formatted_address"),
                },
                phone=google_data.get("formatted_phone_number"),
            )
    
    return FavoriteResponse(
        facility_id=favorite.facility_id,
        facility_name=details.name if details else (favorite.facility_name or "Unknown"),
        facility_type=details.type.value if details and hasattr(details.type, 'value') else "unknown",
        is_valid=is_valid,
        location=details.location.model_dump() if details and details.location else None,
        phone=details.phone if details else None,
        last_verified=datetime.now()
    )


@router.post("/validate-batch", response_model=List[FavoriteResponse])
async def validate_favorites_batch(favorites: List[FavoriteRequest]):
    """
    Validate multiple favorites at once
    """
    results = []
    for favorite in favorites:
        result = await validate_favorite(favorite)
        results.append(result)
    
    return results


@router.post("/export")
async def export_favorites(
    facility_ids: List[str] = Body(..., embed=True)
):
    """
    Export favorites data for backup/sharing
    """
    nhs_service = get_nhs_service()
    google_service = get_google_places_service()
    
    exports = []
    
    for facility_id in facility_ids:
        details = await nhs_service.get_facility_details(facility_id)
        
        if details:
            exports.append({
                "facility_id": facility_id,
                "name": details.name,
                "type": details.type.value,
                "address": details.location.formatted_address if details.location else None,
                "postcode": details.location.postcode if details.location else None,
                "phone": details.phone,
                "ods_code": details.ods_code,
            })
        elif facility_id.startswith("ChI"):
            google_data = await google_service.get_place_details(facility_id)
            if google_data:
                exports.append({
                    "facility_id": facility_id,
                    "name": google_data.get("name"),
                    "type": "google_place",
                    "address": google_data.get("formatted_address"),
                    "phone": google_data.get("formatted_phone_number"),
                })
    
    return {
        "exported_at": datetime.now().isoformat(),
        "count": len(exports),
        "favorites": exports
    }
