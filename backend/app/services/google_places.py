"""
Google Places API Integration Service
Handles communication with Google Places API for additional facility data
"""
import logging

import httpx
from typing import List, Optional, Dict, Any
from ..config import get_settings
from ..models.facility import (
    Facility, FacilityDetails, FacilityType, Location,
    OperatingHours, DayHours
)



logger = logging.getLogger("nhs_locator.google_places")

class GooglePlacesService:
    """Service for interacting with Google Places API"""
    
    def __init__(self):
        self.settings = get_settings()
        self.api_key = self.settings.google_places_api_key
        self.base_url = self.settings.google_places_url
    
    async def search_nearby(
        self,
        latitude: float,
        longitude: float,
        radius_meters: int = 10000,
        facility_type: Optional[FacilityType] = None,
        keyword: Optional[str] = None
    ) -> List[Facility]:
        """
        Search for healthcare facilities near a location using Google Places API
        """
        if not self.api_key:
            return []
        place_type = self._get_google_place_type(facility_type)
        
        params = {
            "location": f"{latitude},{longitude}",
            "radius": radius_meters,
            "key": self.api_key,
        }
        
        if place_type:
            params["type"] = place_type
        
        if keyword:
            params["keyword"] = keyword
        else:
            params["keyword"] = "NHS healthcare"
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/nearbysearch/json",
                    params=params,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                if data.get("status") != "OK":
                    logger.warning(f"Google Places API error: {data.get('status')}")
                    return []
                
                return self._parse_places(data.get("results", []), latitude, longitude, facility_type)
            except httpx.HTTPError as e:
                logger.warning(f"Google Places API error: {e}")
                return []
    
    async def get_place_details(self, place_id: str) -> Optional[Dict[str, Any]]:
        """Get detailed information about a place"""
        if not self.api_key:
            return None
        params = {
            "place_id": place_id,
            "fields": "name,formatted_address,formatted_phone_number,website,opening_hours,reviews,photos,rating,user_ratings_total,geometry,types,wheelchair_accessible_entrance",
            "key": self.api_key,
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/details/json",
                    params=params,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                if data.get("status") != "OK":
                    return None
                
                return data.get("result")
            except httpx.HTTPError as e:
                logger.warning(f"Google Places details error: {e}")
                return None
    
    async def enrich_facility(self, facility: FacilityDetails) -> FacilityDetails:
        """
        Enrich NHS facility data with Google Places information
        Uses the facility name and location to find the matching Google Place
        """
        if not self.api_key:
            return facility
        # Search for the facility by name near its location
        params = {
            "input": f"{facility.name} {facility.location.postcode}",
            "inputtype": "textquery",
            "fields": "place_id,formatted_address,name",
            "locationbias": f"circle:{1000}@{facility.location.latitude},{facility.location.longitude}",
            "key": self.api_key,
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/findplacefromtext/json",
                    params=params,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                candidates = data.get("candidates", [])
                if not candidates:
                    return facility
                
                # Get details for the first match
                place_id = candidates[0].get("place_id")
                if not place_id:
                    return facility
                
                details = await self.get_place_details(place_id)
                if not details:
                    return facility
                
                # Enrich facility with Google data
                return self._merge_google_data(facility, details)
            except httpx.HTTPError as e:
                logger.warning(f"Error enriching facility: {e}")
                return facility
    
    async def autocomplete(
        self,
        query: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """Get autocomplete suggestions for a query"""
        params = {
            "input": query,
            "types": "establishment",
            "key": self.api_key,
        }
        
        if latitude and longitude:
            params["location"] = f"{latitude},{longitude}"
            params["radius"] = 50000  # 50km
        
        # Restrict to UK
        params["components"] = "country:gb"
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/autocomplete/json",
                    params=params,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                return data.get("predictions", [])
            except httpx.HTTPError as e:
                logger.warning(f"Google autocomplete error: {e}")
                return []
    
    def get_photo_url(self, photo_reference: str, max_width: int = 400) -> str:
        """Generate URL for a place photo"""
        return f"{self.base_url}/photo?maxwidth={max_width}&photo_reference={photo_reference}&key={self.api_key}"
    
    def _get_google_place_type(self, facility_type: Optional[FacilityType]) -> Optional[str]:
        """Map our facility types to Google Place types"""
        type_mapping = {
            FacilityType.PHARMACY: "pharmacy",
            FacilityType.GP_SURGERY: "doctor",
            FacilityType.DENTAL: "dentist",
            FacilityType.HOSPITAL: "hospital",
            FacilityType.OPTICIAN: "optician",
        }
        return type_mapping.get(facility_type)
    
    def _calculate_distance(
        self,
        lat1: float, lon1: float,
        lat2: float, lon2: float
    ) -> float:
        """Calculate distance between two points in kilometers"""
        from math import radians, cos, sin, asin, sqrt
        
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * asin(sqrt(a))
        r = 6371
        
        return round(c * r, 2)
    
    def _map_google_type(self, types: List[str]) -> FacilityType:
        """Map Google Place types to our FacilityType"""
        if "pharmacy" in types:
            return FacilityType.PHARMACY
        elif "doctor" in types:
            return FacilityType.GP_SURGERY
        elif "dentist" in types:
            return FacilityType.DENTAL
        elif "hospital" in types:
            return FacilityType.HOSPITAL
        elif "physiotherapist" in types or "health" in types:
            return FacilityType.WALK_IN_CENTRE
        return FacilityType.GP_SURGERY
    
    def _parse_places(
        self,
        results: List[Dict[str, Any]],
        user_lat: float,
        user_lon: float,
        default_type: Optional[FacilityType] = None
    ) -> List[Facility]:
        """Parse Google Places API response into Facility objects"""
        facilities = []
        
        for place in results:
            try:
                geometry = place.get("geometry", {}).get("location", {})
                lat = geometry.get("lat")
                lng = geometry.get("lng")
                
                if not lat or not lng:
                    continue
                
                location = Location(
                    latitude=lat,
                    longitude=lng,
                    formatted_address=place.get("vicinity") or place.get("formatted_address"),
                )
                
                # Determine facility type
                types = place.get("types", [])
                facility_type = default_type or self._map_google_type(types)
                
                # Calculate distance
                distance_km = self._calculate_distance(user_lat, user_lon, lat, lng)
                
                # Check if open
                opening_hours = place.get("opening_hours", {})
                is_open = opening_hours.get("open_now")
                
                facility = Facility(
                    id=place.get("place_id", ""),
                    name=place.get("name", "Unknown"),
                    type=facility_type,
                    location=location,
                    distance_km=distance_km,
                    distance_miles=round(distance_km * 0.621371, 2),
                    is_open=is_open,
                    rating=place.get("rating"),
                    total_reviews=place.get("user_ratings_total"),
                )
                
                facilities.append(facility)
            except Exception as e:
                logger.warning(f"Error parsing Google place: {e}")
                continue
        
        facilities.sort(key=lambda f: f.distance_km or float('inf'))
        return facilities
    
    def _merge_google_data(
        self,
        facility: FacilityDetails,
        google_data: Dict[str, Any]
    ) -> FacilityDetails:
        """Merge Google Places data into facility details"""
        # Add phone if missing
        if not facility.phone and google_data.get("formatted_phone_number"):
            facility.phone = google_data["formatted_phone_number"]
        
        # Add website if missing
        if not facility.website and google_data.get("website"):
            facility.website = google_data["website"]
        
        # Add rating
        facility.rating = google_data.get("rating")
        facility.total_reviews = google_data.get("user_ratings_total")
        
        # Add photos
        photos = google_data.get("photos", [])
        facility.photos = [
            self.get_photo_url(p["photo_reference"])
            for p in photos[:5]  # Limit to 5 photos
        ]
        
        # Add reviews
        facility.reviews = google_data.get("reviews", [])[:5]  # Limit to 5 reviews
        
        # Add accessibility info if available
        if google_data.get("wheelchair_accessible_entrance") is not None:
            facility.wheelchair_accessible = google_data["wheelchair_accessible_entrance"]
        
        # Store Google place ID
        facility.google_place_id = google_data.get("place_id")
        facility.google_data = google_data
        
        # Parse operating hours from Google if NHS data is incomplete
        if not facility.operating_hours and google_data.get("opening_hours"):
            facility.operating_hours = self._parse_google_hours(google_data["opening_hours"])
        
        return facility
    
    def _parse_google_hours(self, opening_hours: Dict[str, Any]) -> OperatingHours:
        """Parse Google opening hours format"""
        weekday_text = opening_hours.get("weekday_text", [])
        periods = opening_hours.get("periods", [])
        
        days_map = {
            0: "sunday",
            1: "monday",
            2: "tuesday",
            3: "wednesday",
            4: "thursday",
            5: "friday",
            6: "saturday",
        }
        
        hours_dict = {}
        
        for period in periods:
            day_num = period.get("open", {}).get("day")
            if day_num is None:
                continue
            
            day_name = days_map.get(day_num)
            if not day_name:
                continue
            
            open_time = period.get("open", {}).get("time", "")
            close_time = period.get("close", {}).get("time", "")
            
            # Format times
            if open_time:
                open_time = f"{open_time[:2]}:{open_time[2:]}"
            if close_time:
                close_time = f"{close_time[:2]}:{close_time[2:]}"
            
            is_24_hours = open_time == "00:00" and close_time == "00:00"
            
            hours_dict[day_name] = DayHours(
                day=day_name.capitalize(),
                open_time=open_time,
                close_time=close_time,
                is_24_hours=is_24_hours,
            )
        
        return OperatingHours(**hours_dict)


# Singleton instance
_google_service: Optional[GooglePlacesService] = None

def get_google_places_service() -> GooglePlacesService:
    """Get or create Google Places service instance"""
    global _google_service
    if _google_service is None:
        _google_service = GooglePlacesService()
    return _google_service
