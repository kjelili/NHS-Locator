"""
NHS Digital API Integration Service
Handles communication with NHS Service Search API
"""
import logging

import httpx
from typing import List, Optional, Dict, Any
from ..config import get_settings
from ..models.facility import (
    Facility, FacilityDetails, FacilityType, Location,
    OperatingHours, DayHours, Service
)



logger = logging.getLogger("nhs_locator.nhs_api")

class NHSAPIService:
    """Service for interacting with NHS Digital APIs"""
    
    def __init__(self):
        self.settings = get_settings()
        self.base_url = self.settings.nhs_api_base_url
        self.api_key = self.settings.nhs_api_key
        self.headers = {
            "subscription-key": self.api_key,
            "Content-Type": "application/json",
        }
    
    async def search_facilities(
        self,
        latitude: float,
        longitude: float,
        radius_km: float = 10.0,
        facility_type: Optional[FacilityType] = None,
        limit: int = 50
    ) -> List[Facility]:
        """
        Search for NHS facilities near a location
        """
        if not self.api_key:
            return []
        # Convert facility type to NHS API filter
        org_type = self._get_nhs_org_type(facility_type)
        
        params = {
            "api-version": "2",
            "latitude": latitude,
            "longitude": longitude,
            "range": int(radius_km),
            "limit": limit,
        }
        
        if org_type:
            params["filter"] = f"OrganisationTypeId eq '{org_type}'"
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/search",
                    params=params,
                    headers=self.headers,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                return self._parse_facilities(data, latitude, longitude)
            except httpx.HTTPError as e:
                logger.warning(f"NHS API error: {e}")
                return []
    
    async def search_pharmacies(
        self,
        latitude: float,
        longitude: float,
        radius_km: float = 10.0,
        limit: int = 50
    ) -> List[Facility]:
        """Search for pharmacies specifically"""
        if not self.api_key:
            return []
        params = {
            "api-version": "2",
            "latitude": latitude,
            "longitude": longitude,
            "range": int(radius_km),
            "limit": limit,
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/Pharmacies",
                    params=params,
                    headers=self.headers,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                return self._parse_facilities(data, latitude, longitude, FacilityType.PHARMACY)
            except httpx.HTTPError as e:
                logger.warning(f"NHS Pharmacy API error: {e}")
                return []
    
    async def search_gp_surgeries(
        self,
        latitude: float,
        longitude: float,
        radius_km: float = 10.0,
        limit: int = 50
    ) -> List[Facility]:
        """Search for GP surgeries specifically"""
        if not self.api_key:
            return []
        params = {
            "api-version": "2",
            "latitude": latitude,
            "longitude": longitude,
            "range": int(radius_km),
            "limit": limit,
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/Organisations",
                    params=params,
                    headers=self.headers,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                # Filter for GP surgeries
                facilities = self._parse_facilities(data, latitude, longitude, FacilityType.GP_SURGERY)
                return [f for f in facilities if f.type == FacilityType.GP_SURGERY]
            except httpx.HTTPError as e:
                logger.warning(f"NHS GP API error: {e}")
                return []
    
    async def get_facility_details(self, ods_code: str) -> Optional[FacilityDetails]:
        """Get detailed information about a specific facility"""
        if not self.api_key:
            return None
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    f"{self.base_url}/Organisations/{ods_code}",
                    headers=self.headers,
                    timeout=self.settings.upstream_timeout
                )
                response.raise_for_status()
                data = response.json()
                
                return self._parse_facility_details(data)
            except httpx.HTTPError as e:
                logger.warning(f"NHS API error fetching details: {e}")
                return None
    
    def _get_nhs_org_type(self, facility_type: Optional[FacilityType]) -> Optional[str]:
        """Map our facility types to NHS organisation type IDs"""
        type_mapping = {
            FacilityType.PHARMACY: "PHA",
            FacilityType.GP_SURGERY: "GPB",
            FacilityType.DENTAL: "DEN",
            FacilityType.OPTICIAN: "OPT",
            FacilityType.HOSPITAL: "HOS",
            FacilityType.WALK_IN_CENTRE: "WIC",
            FacilityType.URGENT_CARE: "UCC",
        }
        return type_mapping.get(facility_type)
    
    def _calculate_distance(
        self,
        lat1: float, lon1: float,
        lat2: float, lon2: float
    ) -> float:
        """Calculate distance between two points in kilometers using Haversine formula"""
        from math import radians, cos, sin, asin, sqrt
        
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * asin(sqrt(a))
        r = 6371  # Radius of Earth in kilometers
        
        return round(c * r, 2)
    
    def _parse_facilities(
        self,
        data: Dict[str, Any],
        user_lat: float,
        user_lon: float,
        default_type: Optional[FacilityType] = None
    ) -> List[Facility]:
        """Parse NHS API response into Facility objects"""
        facilities = []
        
        # Handle different response structures
        items = data.get("value", data.get("Organisations", data.get("results", [])))
        
        for item in items:
            try:
                # Extract location
                lat = item.get("Latitude") or item.get("latitude")
                lon = item.get("Longitude") or item.get("longitude")
                
                if not lat or not lon:
                    continue
                
                location = Location(
                    latitude=float(lat),
                    longitude=float(lon),
                    address_line_1=item.get("Address1") or item.get("address1"),
                    address_line_2=item.get("Address2") or item.get("address2"),
                    city=item.get("City") or item.get("city"),
                    county=item.get("County") or item.get("county"),
                    postcode=item.get("Postcode") or item.get("postcode"),
                )
                
                # Build formatted address
                address_parts = [
                    location.address_line_1,
                    location.address_line_2,
                    location.city,
                    location.postcode
                ]
                location.formatted_address = ", ".join(filter(None, address_parts))
                
                # Determine facility type
                org_type = item.get("OrganisationTypeId") or item.get("organisationTypeId")
                facility_type = self._map_org_type(org_type) or default_type or FacilityType.GP_SURGERY
                
                # Calculate distance
                distance_km = self._calculate_distance(user_lat, user_lon, float(lat), float(lon))
                
                facility = Facility(
                    id=item.get("ODSCode") or item.get("odsCode") or item.get("OrganisationID", ""),
                    name=item.get("OrganisationName") or item.get("organisationName") or item.get("Name", "Unknown"),
                    type=facility_type,
                    location=location,
                    distance_km=distance_km,
                    distance_miles=round(distance_km * 0.621371, 2),
                    phone=item.get("Phone") or item.get("phone"),
                    ods_code=item.get("ODSCode") or item.get("odsCode"),
                    nhs_url=item.get("URL") or item.get("url"),
                    key_services=self._extract_key_services(item),
                )
                
                facilities.append(facility)
            except Exception as e:
                logger.warning(f"Error parsing facility: {e}")
                continue
        
        # Sort by distance
        facilities.sort(key=lambda f: f.distance_km or float('inf'))
        return facilities
    
    def _map_org_type(self, org_type: Optional[str]) -> Optional[FacilityType]:
        """Map NHS organisation type to our FacilityType enum"""
        if not org_type:
            return None
        
        type_mapping = {
            "PHA": FacilityType.PHARMACY,
            "GPB": FacilityType.GP_SURGERY,
            "DEN": FacilityType.DENTAL,
            "OPT": FacilityType.OPTICIAN,
            "HOS": FacilityType.HOSPITAL,
            "WIC": FacilityType.WALK_IN_CENTRE,
            "UCC": FacilityType.URGENT_CARE,
            "MH": FacilityType.MENTAL_HEALTH,
        }
        return type_mapping.get(org_type.upper())
    
    def _extract_key_services(self, item: Dict[str, Any]) -> List[str]:
        """Extract key services for display"""
        services = []
        
        # Check for common service indicators
        if item.get("OpeningTimes", {}).get("Is24Hours"):
            services.append("24 Hours")
        if item.get("EPS"):
            services.append("Electronic Prescriptions")
        if item.get("Wheelchair"):
            services.append("Wheelchair Access")
        if item.get("Parking"):
            services.append("Parking")
        
        return services[:3]  # Limit to 3 key services
    
    def _parse_facility_details(self, data: Dict[str, Any]) -> FacilityDetails:
        """Parse detailed facility information"""
        location = Location(
            latitude=float(data.get("Latitude", 0)),
            longitude=float(data.get("Longitude", 0)),
            address_line_1=data.get("Address1"),
            address_line_2=data.get("Address2"),
            city=data.get("City"),
            county=data.get("County"),
            postcode=data.get("Postcode"),
        )
        
        # Parse operating hours
        operating_hours = self._parse_opening_times(data.get("OpeningTimes", {}))
        
        # Parse services
        services = [
            Service(id=str(i), name=s.get("ServiceName", s), description=s.get("Description"))
            for i, s in enumerate(data.get("Services", []))
        ]
        
        org_type = data.get("OrganisationTypeId")
        
        return FacilityDetails(
            id=data.get("ODSCode", ""),
            name=data.get("OrganisationName", "Unknown"),
            type=self._map_org_type(org_type) or FacilityType.GP_SURGERY,
            location=location,
            phone=data.get("Phone"),
            website=data.get("Website"),
            email=data.get("Email"),
            fax=data.get("Fax"),
            operating_hours=operating_hours,
            services=services,
            accepting_new_patients=data.get("AcceptingPatients"),
            wheelchair_accessible=data.get("Wheelchair"),
            parking_available=data.get("Parking"),
            ods_code=data.get("ODSCode"),
            nhs_url=data.get("URL"),
            nhs_data=data,
        )
    
    def _parse_opening_times(self, times_data: Dict[str, Any]) -> OperatingHours:
        """Parse NHS opening times format"""
        days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
        hours_dict = {}
        
        for day in days:
            day_data = times_data.get(day.capitalize(), {})
            if day_data:
                hours_dict[day] = DayHours(
                    day=day.capitalize(),
                    open_time=day_data.get("OpeningTime"),
                    close_time=day_data.get("ClosingTime"),
                    is_closed=day_data.get("IsClosed", False),
                    is_24_hours=day_data.get("Is24Hours", False),
                )
        
        return OperatingHours(**hours_dict)


# Singleton instance
_nhs_service: Optional[NHSAPIService] = None

def get_nhs_service() -> NHSAPIService:
    """Get or create NHS API service instance"""
    global _nhs_service
    if _nhs_service is None:
        _nhs_service = NHSAPIService()
    return _nhs_service
