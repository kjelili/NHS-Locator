"""
Facility data models for CareLocator UK
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum
from datetime import datetime, time


class FacilityType(str, Enum):
    """Types of NHS healthcare facilities"""
    PHARMACY = "pharmacy"
    GP_SURGERY = "gp_surgery"
    WALK_IN_CENTRE = "walk_in_centre"
    MINOR_INJURIES = "minor_injuries"
    HOSPITAL = "hospital"
    DENTAL = "dental"
    OPTICIAN = "optician"
    URGENT_CARE = "urgent_care"
    MENTAL_HEALTH = "mental_health"


class Location(BaseModel):
    """Geographic location"""
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    address_line_1: Optional[str] = None
    address_line_2: Optional[str] = None
    city: Optional[str] = None
    county: Optional[str] = None
    postcode: Optional[str] = None
    formatted_address: Optional[str] = None


class DayHours(BaseModel):
    """Operating hours for a single day"""
    day: str
    open_time: Optional[str] = None
    close_time: Optional[str] = None
    is_closed: bool = False
    is_24_hours: bool = False


class OperatingHours(BaseModel):
    """Weekly operating hours"""
    monday: Optional[DayHours] = None
    tuesday: Optional[DayHours] = None
    wednesday: Optional[DayHours] = None
    thursday: Optional[DayHours] = None
    friday: Optional[DayHours] = None
    saturday: Optional[DayHours] = None
    sunday: Optional[DayHours] = None
    bank_holidays: Optional[str] = None
    
    def is_open_now(self, now: Optional[datetime] = None) -> bool:
        """Check if facility is currently open (UK local time, handles overnight hours)"""
        from datetime import timedelta
        from zoneinfo import ZoneInfo

        london = ZoneInfo("Europe/London")
        now = now.astimezone(london) if now else datetime.now(london)
        current = now.strftime("%H:%M")

        def hours_for(day: datetime) -> Optional[DayHours]:
            return getattr(self, day.strftime("%A").lower(), None)

        def is_overnight(h: DayHours) -> bool:
            return bool(h.open_time and h.close_time and h.close_time <= h.open_time)

        # Still inside yesterday's overnight opening (e.g. 22:00-02:00)?
        yesterday = hours_for(now - timedelta(days=1))
        if yesterday and not yesterday.is_closed and is_overnight(yesterday) and current < yesterday.close_time:
            return True

        today = hours_for(now)
        if today is None or today.is_closed:
            return False
        if today.is_24_hours:
            return True
        if today.open_time and today.close_time:
            if is_overnight(today):
                return current >= today.open_time
            return today.open_time <= current < today.close_time
        return False


class Service(BaseModel):
    """Healthcare service offered by a facility"""
    id: str
    name: str
    description: Optional[str] = None
    category: Optional[str] = None


class Facility(BaseModel):
    """Basic facility information for list views"""
    id: str
    name: str
    type: FacilityType
    location: Location
    distance_km: Optional[float] = None
    distance_miles: Optional[float] = None
    is_open: Optional[bool] = None
    phone: Optional[str] = None
    rating: Optional[float] = Field(None, ge=0, le=5)
    total_reviews: Optional[int] = None
    
    # Key services shown in list
    key_services: List[str] = []
    
    # For NHS facilities
    ods_code: Optional[str] = None
    nhs_url: Optional[str] = None


class FacilityDetails(Facility):
    """Full facility details for detail view"""
    website: Optional[str] = None
    email: Optional[str] = None
    fax: Optional[str] = None
    
    operating_hours: Optional[OperatingHours] = None
    services: List[Service] = []
    
    # GP-specific
    accepting_new_patients: Optional[bool] = None
    patient_group: Optional[str] = None
    
    # Additional info
    parking_available: Optional[bool] = None
    wheelchair_accessible: Optional[bool] = None
    induction_loop: Optional[bool] = None
    
    # From Google Places
    google_place_id: Optional[str] = None
    photos: List[str] = []
    reviews: List[dict] = []
    
    # Travel info
    walk_time_minutes: Optional[int] = None
    drive_time_minutes: Optional[int] = None
    
    # Raw data reference
    nhs_data: Optional[dict] = None
    google_data: Optional[dict] = None


class FacilityListResponse(BaseModel):
    """Response for facility list queries"""
    facilities: List[Facility]
    total: int
    page: int = 1
    per_page: int = 20
    has_more: bool = False
    search_location: Optional[Location] = None
