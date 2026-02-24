"""
Facilities API Routes
Endpoints for fetching and managing healthcare facilities
"""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional, List
from ..models.facility import (
    Facility, FacilityDetails, FacilityType,
    FacilityListResponse, Location
)
from ..services.nhs_api import get_nhs_service
from ..services.google_places import get_google_places_service


router = APIRouter(prefix="/facilities", tags=["facilities"])


@router.get("/nearby", response_model=FacilityListResponse)
async def get_nearby_facilities(
    latitude: float = Query(..., ge=-90, le=90, description="Latitude"),
    longitude: float = Query(..., ge=-180, le=180, description="Longitude"),
    radius_km: float = Query(default=10.0, ge=0.5, le=50.0, description="Search radius in kilometers"),
    facility_type: Optional[FacilityType] = Query(default=None, description="Filter by facility type"),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
):
    """
    Get healthcare facilities near a location
    """
    nhs_service = get_nhs_service()
    
    # Fetch based on facility type
    if facility_type == FacilityType.PHARMACY:
        facilities = await nhs_service.search_pharmacies(
            latitude, longitude, radius_km, limit=per_page * 2
        )
    elif facility_type == FacilityType.GP_SURGERY:
        facilities = await nhs_service.search_gp_surgeries(
            latitude, longitude, radius_km, limit=per_page * 2
        )
    else:
        facilities = await nhs_service.search_facilities(
            latitude, longitude, radius_km, facility_type, limit=per_page * 2
        )
    
    # Paginate
    total = len(facilities)
    start = (page - 1) * per_page
    end = start + per_page
    page_facilities = facilities[start:end]
    
    return FacilityListResponse(
        facilities=page_facilities,
        total=total,
        page=page,
        per_page=per_page,
        has_more=end < total,
        search_location=Location(latitude=latitude, longitude=longitude)
    )


@router.get("/pharmacies", response_model=List[Facility])
async def get_nearby_pharmacies(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=10.0, ge=0.5, le=50.0),
    limit: int = Query(default=20, ge=1, le=50),
):
    """
    Quick endpoint to get nearby pharmacies
    """
    nhs_service = get_nhs_service()
    facilities = await nhs_service.search_pharmacies(
        latitude, longitude, radius_km, limit=limit
    )
    return facilities


@router.get("/gp-surgeries", response_model=List[Facility])
async def get_nearby_gp_surgeries(
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=10.0, ge=0.5, le=50.0),
    limit: int = Query(default=20, ge=1, le=50),
):
    """
    Quick endpoint to get nearby GP surgeries
    """
    nhs_service = get_nhs_service()
    facilities = await nhs_service.search_gp_surgeries(
        latitude, longitude, radius_km, limit=limit
    )
    return facilities


@router.get("/{facility_id}", response_model=FacilityDetails)
async def get_facility_details(
    facility_id: str,
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    enrich: bool = Query(default=True, description="Enrich with Google Places data"),
):
    """
    Get detailed information about a specific facility
    """
    nhs_service = get_nhs_service()
    google_service = get_google_places_service()
    
    # First try NHS API
    details = await nhs_service.get_facility_details(facility_id)
    
    if not details:
        # Try to fetch from Google if it's a Google Place ID
        if facility_id.startswith("ChI"):
            google_data = await google_service.get_place_details(facility_id)
            if google_data:
                # Convert Google data to FacilityDetails
                geometry = google_data.get("geometry", {}).get("location", {})
                location = Location(
                    latitude=geometry.get("lat", 0),
                    longitude=geometry.get("lng", 0),
                    formatted_address=google_data.get("formatted_address"),
                )
                
                details = FacilityDetails(
                    id=facility_id,
                    name=google_data.get("name", "Unknown"),
                    type=FacilityType.GP_SURGERY,  # Default
                    location=location,
                    phone=google_data.get("formatted_phone_number"),
                    website=google_data.get("website"),
                    rating=google_data.get("rating"),
                    total_reviews=google_data.get("user_ratings_total"),
                    google_place_id=facility_id,
                    google_data=google_data,
                )
    
    if not details:
        raise HTTPException(status_code=404, detail="Facility not found")
    
    # Enrich with Google data
    if enrich and not details.google_data:
        details = await google_service.enrich_facility(details)
    
    # Calculate distance if user location provided
    if latitude is not None and longitude is not None:
        from math import radians, cos, sin, asin, sqrt
        
        lat1, lon1 = radians(latitude), radians(longitude)
        lat2, lon2 = radians(details.location.latitude), radians(details.location.longitude)
        
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * asin(sqrt(a))
        r = 6371
        
        details.distance_km = round(c * r, 2)
        details.distance_miles = round(details.distance_km * 0.621371, 2)
    
    return details


@router.get("/types/list", response_model=List[dict])
async def get_facility_types():
    """
    Get list of available facility types with labels
    """
    return [
        {"value": "pharmacy", "label": "Pharmacy", "icon": "💊"},
        {"value": "gp_surgery", "label": "GP Surgery", "icon": "🩺"},
        {"value": "walk_in_centre", "label": "Walk-in Centre", "icon": "🚶"},
        {"value": "minor_injuries", "label": "Minor Injuries Unit", "icon": "🩹"},
        {"value": "hospital", "label": "Hospital", "icon": "🏥"},
        {"value": "dental", "label": "Dental Practice", "icon": "🦷"},
        {"value": "optician", "label": "Optician", "icon": "👓"},
        {"value": "urgent_care", "label": "Urgent Care", "icon": "🚑"},
        {"value": "mental_health", "label": "Mental Health", "icon": "🧠"},
    ]
