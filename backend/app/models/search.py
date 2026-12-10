"""
Search-related models for CareLocator UK
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from .facility import FacilityType, Facility, Location


class SearchFilters(BaseModel):
    """Filters for search queries"""
    # Facility types
    facility_types: List[FacilityType] = []
    
    # Services
    services: List[str] = []
    
    # Opening hours
    open_now: bool = False
    open_24_hours: bool = False
    open_after: Optional[str] = None  # HH:MM format
    
    # Accessibility
    wheelchair_accessible: Optional[bool] = None
    induction_loop: Optional[bool] = None
    parking_available: Optional[bool] = None
    
    # GP-specific
    accepting_new_patients: Optional[bool] = None
    
    # Distance
    max_distance_km: Optional[float] = None
    
    # Ratings
    min_rating: Optional[float] = Field(None, ge=0, le=5)


class SearchQuery(BaseModel):
    """Search query parameters"""
    # Text query (for AI search)
    query: Optional[str] = None
    
    # Location
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    postcode: Optional[str] = None
    address: Optional[str] = None
    
    # Search radius
    radius_km: float = Field(default=10.0, ge=0.5, le=50.0)
    
    # Filters
    filters: Optional[SearchFilters] = None
    
    # Pagination
    page: int = Field(default=1, ge=1)
    per_page: int = Field(default=20, ge=1, le=100)
    
    # Sorting
    sort_by: str = "distance"  # distance, rating, name, relevance


class AutocompleteResult(BaseModel):
    """Single autocomplete suggestion"""
    text: str
    type: str  # "facility", "service", "location", "query"
    subtext: Optional[str] = None
    facility_id: Optional[str] = None
    facility_type: Optional[FacilityType] = None
    location: Optional[Location] = None
    score: float = 0.0


class AutocompleteResponse(BaseModel):
    """Response for autocomplete queries"""
    suggestions: List[AutocompleteResult]
    query: str


class SearchResponse(BaseModel):
    """Response for search queries"""
    facilities: List[Facility]
    total: int
    page: int
    per_page: int
    has_more: bool
    
    # Search metadata
    query: Optional[str] = None
    search_location: Optional[Location] = None
    radius_km: float
    
    # AI insights
    interpreted_query: Optional[str] = None
    suggested_filters: List[str] = []
    related_searches: List[str] = []
