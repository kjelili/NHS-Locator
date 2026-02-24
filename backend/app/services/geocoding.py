"""
Geocoding Service
Handles address-to-coordinates and reverse geocoding
"""
import httpx
from typing import Optional, Tuple, List, Dict, Any
from ..config import get_settings
from ..models.facility import Location


class GeocodingService:
    """Service for geocoding and reverse geocoding"""
    
    def __init__(self):
        self.settings = get_settings()
        self.api_key = self.settings.google_maps_api_key
        self.base_url = self.settings.google_geocoding_url
    
    async def geocode(self, address: str) -> Optional[Location]:
        """
        Convert an address or postcode to coordinates
        """
        params = {
            "address": address,
            "key": self.api_key,
            "region": "gb",  # Bias towards UK
            "components": "country:GB",  # Restrict to UK
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    self.base_url,
                    params=params,
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                
                if data.get("status") != "OK":
                    print(f"Geocoding error: {data.get('status')}")
                    return None
                
                results = data.get("results", [])
                if not results:
                    return None
                
                return self._parse_geocode_result(results[0])
            except httpx.HTTPError as e:
                print(f"Geocoding API error: {e}")
                return None
    
    async def reverse_geocode(
        self,
        latitude: float,
        longitude: float
    ) -> Optional[Location]:
        """
        Convert coordinates to an address
        """
        params = {
            "latlng": f"{latitude},{longitude}",
            "key": self.api_key,
            "result_type": "street_address|locality|postal_code",
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    self.base_url,
                    params=params,
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                
                if data.get("status") != "OK":
                    # Return basic location if reverse geocoding fails
                    return Location(
                        latitude=latitude,
                        longitude=longitude,
                    )
                
                results = data.get("results", [])
                if not results:
                    return Location(
                        latitude=latitude,
                        longitude=longitude,
                    )
                
                return self._parse_geocode_result(results[0])
            except httpx.HTTPError as e:
                print(f"Reverse geocoding error: {e}")
                return Location(
                    latitude=latitude,
                    longitude=longitude,
                )
    
    async def autocomplete_address(
        self,
        query: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Get address autocomplete suggestions
        """
        params = {
            "input": query,
            "key": self.api_key,
            "components": "country:gb",
            "types": "geocode",
        }
        
        if latitude and longitude:
            params["location"] = f"{latitude},{longitude}"
            params["radius"] = 50000  # 50km bias
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(
                    "https://maps.googleapis.com/maps/api/place/autocomplete/json",
                    params=params,
                    timeout=30.0
                )
                response.raise_for_status()
                data = response.json()
                
                predictions = data.get("predictions", [])
                return [
                    {
                        "description": p.get("description"),
                        "place_id": p.get("place_id"),
                        "main_text": p.get("structured_formatting", {}).get("main_text"),
                        "secondary_text": p.get("structured_formatting", {}).get("secondary_text"),
                    }
                    for p in predictions
                ]
            except httpx.HTTPError as e:
                print(f"Address autocomplete error: {e}")
                return []
    
    async def get_location_name(
        self,
        latitude: float,
        longitude: float
    ) -> str:
        """
        Get a human-readable location name (e.g., "Near Newcastle upon Tyne")
        """
        location = await self.reverse_geocode(latitude, longitude)
        
        if location and location.city:
            return f"Near {location.city}"
        elif location and location.formatted_address:
            # Extract city from formatted address
            parts = location.formatted_address.split(",")
            if len(parts) >= 2:
                return f"Near {parts[-2].strip()}"
        
        return "Current Location"
    
    def validate_uk_postcode(self, postcode: str) -> bool:
        """
        Validate if a string looks like a UK postcode
        """
        import re
        # UK postcode regex pattern
        pattern = r'^[A-Z]{1,2}[0-9][0-9A-Z]?\s?[0-9][A-Z]{2}$'
        return bool(re.match(pattern, postcode.upper().strip()))
    
    def _parse_geocode_result(self, result: Dict[str, Any]) -> Location:
        """Parse a Google Geocoding API result into a Location"""
        geometry = result.get("geometry", {}).get("location", {})
        
        # Extract address components
        components = {}
        for component in result.get("address_components", []):
            types = component.get("types", [])
            if "street_number" in types:
                components["street_number"] = component.get("long_name")
            elif "route" in types:
                components["route"] = component.get("long_name")
            elif "locality" in types or "postal_town" in types:
                components["city"] = component.get("long_name")
            elif "administrative_area_level_2" in types:
                components["county"] = component.get("long_name")
            elif "postal_code" in types:
                components["postcode"] = component.get("long_name")
        
        # Build address line 1
        address_line_1 = None
        if components.get("street_number") and components.get("route"):
            address_line_1 = f"{components['street_number']} {components['route']}"
        elif components.get("route"):
            address_line_1 = components["route"]
        
        return Location(
            latitude=geometry.get("lat"),
            longitude=geometry.get("lng"),
            address_line_1=address_line_1,
            city=components.get("city"),
            county=components.get("county"),
            postcode=components.get("postcode"),
            formatted_address=result.get("formatted_address"),
        )


# Singleton instance
_geocoding_service: Optional[GeocodingService] = None

def get_geocoding_service() -> GeocodingService:
    """Get or create Geocoding service instance"""
    global _geocoding_service
    if _geocoding_service is None:
        _geocoding_service = GeocodingService()
    return _geocoding_service
