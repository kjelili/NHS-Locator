"""
Search API Routes
AI-enhanced search endpoints
"""
from fastapi import APIRouter, Query, Body
from typing import Optional, List
from ..models.search import (
    SearchQuery, SearchFilters, SearchResponse,
    AutocompleteResponse
)
from ..models.facility import Facility, FacilityType
from ..services.ai_search import get_ai_search_service


router = APIRouter(prefix="/search", tags=["search"])


@router.post("", response_model=SearchResponse)
async def search_facilities(query: SearchQuery):
    """
    AI-powered facility search
    
    Supports:
    - Natural language queries ("where can I get a flu jab?")
    - Location-based search (coordinates, postcode, or address)
    - Advanced filters (facility type, services, open now, etc.)
    - Semantic search with typo correction
    """
    ai_search = get_ai_search_service()
    return await ai_search.search(query)


@router.get("", response_model=SearchResponse)
async def search_facilities_get(
    q: Optional[str] = Query(default=None, description="Search query"),
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    postcode: Optional[str] = Query(default=None),
    radius_km: float = Query(default=10.0, ge=0.5, le=50.0),
    facility_type: Optional[FacilityType] = Query(default=None),
    open_now: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=20, ge=1, le=100),
):
    """
    Search facilities (GET version for simple queries)
    """
    filters = SearchFilters(
        facility_types=[facility_type] if facility_type else [],
        open_now=open_now
    )
    
    query = SearchQuery(
        query=q,
        latitude=latitude,
        longitude=longitude,
        postcode=postcode,
        radius_km=radius_km,
        filters=filters,
        page=page,
        per_page=per_page
    )
    
    ai_search = get_ai_search_service()
    return await ai_search.search(query)


@router.get("/autocomplete", response_model=AutocompleteResponse)
async def autocomplete(
    q: str = Query(..., min_length=1, description="Search query"),
    latitude: Optional[float] = Query(default=None, ge=-90, le=90),
    longitude: Optional[float] = Query(default=None, ge=-180, le=180),
    limit: int = Query(default=8, ge=1, le=20),
):
    """
    Get autocomplete suggestions for a search query
    
    Returns suggestions for:
    - Facility names
    - Services
    - Locations
    - Common search queries
    """
    ai_search = get_ai_search_service()
    return await ai_search.autocomplete(
        query=q,
        latitude=latitude,
        longitude=longitude,
        limit=limit
    )


@router.get("/quick/{search_type}", response_model=List[Facility])
async def quick_search(
    search_type: str,
    latitude: float = Query(..., ge=-90, le=90),
    longitude: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=10.0, ge=0.5, le=50.0),
):
    """
    Quick search for common facility types
    
    Supported types:
    - pharmacy
    - gp (GP surgeries)
    - health_centre
    - walk_in
    - urgent_care
    - dental
    - hospital
    """
    valid_types = ["pharmacy", "gp", "health_centre", "walk_in", "urgent_care", "dental", "hospital"]
    if search_type not in valid_types:
        search_type = "pharmacy"
    
    ai_search = get_ai_search_service()
    return await ai_search.quick_search(
        search_type=search_type,
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km
    )


@router.get("/services", response_model=List[dict])
async def get_searchable_services():
    """
    Get list of searchable services
    """
    return [
        {"id": "prescription", "name": "Prescription Collection", "category": "pharmacy"},
        {"id": "flu_vaccination", "name": "Flu Vaccination", "category": "vaccination"},
        {"id": "covid_vaccination", "name": "COVID Vaccination", "category": "vaccination"},
        {"id": "blood_pressure", "name": "Blood Pressure Check", "category": "health_check"},
        {"id": "blood_test", "name": "Blood Test", "category": "health_check"},
        {"id": "minor_ailments", "name": "Minor Ailments Service", "category": "pharmacy"},
        {"id": "emergency_contraception", "name": "Emergency Contraception", "category": "pharmacy"},
        {"id": "travel_vaccinations", "name": "Travel Vaccinations", "category": "vaccination"},
        {"id": "smoking_cessation", "name": "Smoking Cessation", "category": "support"},
        {"id": "new_patient", "name": "New Patient Registration", "category": "gp"},
        {"id": "24_hour", "name": "24 Hour Service", "category": "availability"},
        {"id": "weekend", "name": "Weekend Opening", "category": "availability"},
        {"id": "late_night", "name": "Late Night Opening", "category": "availability"},
    ]
