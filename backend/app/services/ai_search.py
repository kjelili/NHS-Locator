"""
AI Search Service
Orchestrates all AI components for intelligent facility search
"""
import asyncio
import logging
from typing import List, Optional, Dict, Any, Tuple

from fastapi import HTTPException
from starlette.concurrency import run_in_threadpool
from ..models.facility import Facility, FacilityDetails, FacilityType
from ..models.search import (
    SearchQuery, SearchFilters, SearchResponse,
    AutocompleteResult, AutocompleteResponse
)
from ..ai.embeddings import get_embedding_service
from ..ai.fuzzy_match import get_fuzzy_matcher
from ..ai.vector_store import get_vector_store
from ..ai.ranking import get_ranking_service
from .nhs_api import get_nhs_service
from .google_places import get_google_places_service
from .geocoding import get_geocoding_service


logger = logging.getLogger("nhs_locator.ai_search")


class AISearchService:
    """Orchestrates AI-powered facility search"""
    
    def __init__(self):
        self.embedding_service = get_embedding_service()
        self.fuzzy_matcher = get_fuzzy_matcher()
        self.vector_store = get_vector_store()
        self.ranking_service = get_ranking_service()
        self.nhs_service = get_nhs_service()
        self.google_service = get_google_places_service()
        self.geocoding_service = get_geocoding_service()
    
    async def search(self, query: SearchQuery) -> SearchResponse:
        """
        Perform AI-enhanced facility search
        """
        # Resolve location
        latitude, longitude = await self._resolve_location(query)
        
        # Get location info for response
        search_location = await self.geocoding_service.reverse_geocode(latitude, longitude)
        
        # Analyze query intent
        interpreted_query = None
        facility_type = None
        service_intents = []
        semantic_scores = {}
        
        if query.query:
            # Correct spelling
            corrected_query = self.fuzzy_matcher.correct_query(query.query)
            if corrected_query != query.query.lower():
                interpreted_query = corrected_query
            
            # Extract facility type from query
            facility_type = self.fuzzy_matcher.extract_facility_type(corrected_query)
            
            # Extract service intents
            service_intents = self.fuzzy_matcher.extract_service_intent(corrected_query)
            
            # Generate query embedding for semantic search
            # Model inference is CPU-bound: keep it off the event loop
            query_embedding = await run_in_threadpool(self.embedding_service.encode_query, corrected_query)
            
            # Search vector store for semantically similar facilities
            if self.vector_store.size > 0:
                semantic_results = self.vector_store.search(
                    query_embedding,
                    k=query.per_page * 2,
                    threshold=0.3
                )
                semantic_scores = {r[0]: r[1] for r in semantic_results}
        
        # Fetch facilities from APIs
        facilities = await self._fetch_facilities(
            latitude=latitude,
            longitude=longitude,
            radius_km=query.radius_km,
            facility_type=self._map_facility_type(facility_type),
            filters=query.filters
        )
        
        # Add facilities to vector store for future searches
        await run_in_threadpool(self._index_facilities, facilities)
        
        # Apply filters
        if query.filters:
            facilities = self._apply_filters(facilities, query.filters)
        
        # Rank results
        ranked_facilities = self.ranking_service.rank(
            facilities=facilities,
            query=query.query,
            semantic_scores=semantic_scores,
            filters=query.filters
        )
        
        # Paginate
        start = (query.page - 1) * query.per_page
        end = start + query.per_page
        page_facilities = ranked_facilities[start:end]
        
        # Generate suggested filters and related searches
        suggested_filters = self._generate_suggested_filters(facilities, query.filters)
        related_searches = self._generate_related_searches(query.query, service_intents)
        
        return SearchResponse(
            facilities=page_facilities,
            total=len(ranked_facilities),
            page=query.page,
            per_page=query.per_page,
            has_more=end < len(ranked_facilities),
            query=query.query,
            search_location=search_location,
            radius_km=query.radius_km,
            interpreted_query=interpreted_query,
            suggested_filters=suggested_filters,
            related_searches=related_searches
        )
    
    async def autocomplete(
        self,
        query: str,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        limit: int = 8
    ) -> AutocompleteResponse:
        """
        Get autocomplete suggestions for a search query
        """
        suggestions: List[AutocompleteResult] = []
        
        # 1. Check for facility type matches
        facility_type = self.fuzzy_matcher.extract_facility_type(query)
        if facility_type:
            suggestions.append(AutocompleteResult(
                text=f"Find {facility_type.replace('_', ' ')}",
                type="facility_type",
                subtext="Search by type",
                score=0.9
            ))
        
        # 2. Check for service matches
        service_matches = self.fuzzy_matcher.match_service(query, limit=3)
        for service, score in service_matches:
            suggestions.append(AutocompleteResult(
                text=service.title(),
                type="service",
                subtext="Service",
                score=score
            ))
        
        # 3. Semantic search in vector store
        if self.vector_store.size > 0 and len(query) >= 2:
            query_embedding = await run_in_threadpool(self.embedding_service.encode_query, query)
            semantic_results = self.vector_store.search(
                query_embedding,
                k=5,
                threshold=0.4
            )
            
            for facility_id, score, metadata in semantic_results:
                suggestions.append(AutocompleteResult(
                    text=metadata.get("name", "Unknown"),
                    type="facility",
                    subtext=metadata.get("type", ""),
                    facility_id=facility_id,
                    score=score
                ))
        
        # 4. Location autocomplete
        if latitude and longitude:
            address_suggestions = await self.geocoding_service.autocomplete_address(
                query, latitude, longitude
            )
            for addr in address_suggestions[:3]:
                suggestions.append(AutocompleteResult(
                    text=addr.get("main_text", addr.get("description", "")),
                    type="location",
                    subtext=addr.get("secondary_text", ""),
                    score=0.6
                ))
        
        # Sort by score and deduplicate
        suggestions.sort(key=lambda x: x.score, reverse=True)
        seen = set()
        unique_suggestions = []
        for s in suggestions:
            if s.text.lower() not in seen:
                seen.add(s.text.lower())
                unique_suggestions.append(s)
                if len(unique_suggestions) >= limit:
                    break
        
        return AutocompleteResponse(
            suggestions=unique_suggestions,
            query=query
        )
    
    async def quick_search(
        self,
        search_type: str,
        latitude: float,
        longitude: float,
        radius_km: float = 10.0
    ) -> List[Facility]:
        """
        Quick search for common facility types
        Used by quick action buttons
        """
        type_mapping = {
            "pharmacy": FacilityType.PHARMACY,
            "gp": FacilityType.GP_SURGERY,
            "health_centre": FacilityType.GP_SURGERY,
            "walk_in": FacilityType.WALK_IN_CENTRE,
            "urgent_care": FacilityType.URGENT_CARE,
            "dental": FacilityType.DENTAL,
            "hospital": FacilityType.HOSPITAL,
        }
        
        facility_type = type_mapping.get(search_type, FacilityType.PHARMACY)
        
        facilities = await self._fetch_facilities(
            latitude=latitude,
            longitude=longitude,
            radius_km=radius_km,
            facility_type=facility_type
        )
        
        # Quick rank by distance and open status
        ranked = self.ranking_service.rank(facilities)
        
        return ranked[:20]
    
    async def _resolve_location(
        self,
        query: SearchQuery
    ) -> Tuple[float, float]:
        """Resolve search location from query parameters"""
        # Direct coordinates
        if query.latitude is not None and query.longitude is not None:
            return query.latitude, query.longitude
        
        # Geocode postcode / address. If the caller asked for a specific place and
        # we can't find it, say so — silently searching the default city would
        # show results for the wrong area.
        place = query.postcode or query.address
        if place:
            location = await self.geocoding_service.geocode(place)
            if location:
                return location.latitude, location.longitude
            raise HTTPException(status_code=400, detail=f"Could not find location: {place}")
        
        # No location given: default (Newcastle upon Tyne)
        from ..config import get_settings
        settings = get_settings()
        return settings.default_latitude, settings.default_longitude
    
    async def _fetch_facilities(
        self,
        latitude: float,
        longitude: float,
        radius_km: float,
        facility_type: Optional[FacilityType] = None,
        filters: Optional[SearchFilters] = None
    ) -> List[Facility]:
        """Fetch facilities from NHS and Google APIs"""
        if facility_type == FacilityType.PHARMACY:
            nhs_call = self.nhs_service.search_pharmacies(latitude, longitude, radius_km)
        elif facility_type == FacilityType.GP_SURGERY:
            nhs_call = self.nhs_service.search_gp_surgeries(latitude, longitude, radius_km)
        else:
            nhs_call = self.nhs_service.search_facilities(latitude, longitude, radius_km, facility_type)

        keyword = f"NHS {facility_type.value.replace('_', ' ')}" if facility_type else None
        google_call = self.google_service.search_nearby(
            latitude=latitude,
            longitude=longitude,
            radius_meters=int(radius_km * 1000),
            facility_type=facility_type,
            keyword=keyword,
        )

        # Query both sources concurrently; one failing must not sink the other
        nhs_result, google_result = await asyncio.gather(nhs_call, google_call, return_exceptions=True)

        all_facilities: List[Facility] = []
        if isinstance(nhs_result, BaseException):
            logger.warning(f"Error fetching from NHS API: {nhs_result}")
        else:
            all_facilities.extend(nhs_result)

        if isinstance(google_result, BaseException):
            logger.warning(f"Error fetching from Google API: {google_result}")
        else:
            # Deduplicate against NHS results
            nhs_names = {f.name.lower() for f in all_facilities}
            all_facilities.extend(gf for gf in google_result if gf.name.lower() not in nhs_names)

        # Final deduplication using fuzzy matching
        deduplicated = self.fuzzy_matcher.deduplicate_facilities(
            [f.model_dump() for f in all_facilities],
            name_key="name",
            threshold=0.85
        )
        
        return [Facility(**f) for f in deduplicated]
    
    def _index_facilities(self, facilities: List[Facility]):
        """Index facilities in vector store for future searches"""
        for facility in facilities:
            if self.vector_store.get_metadata(facility.id):
                continue  # Already indexed
            
            # Generate embedding
            embedding = self.embedding_service.encode_facility(
                name=facility.name,
                services=facility.key_services
            )
            
            # Add to vector store
            self.vector_store.add(
                facility_id=facility.id,
                embedding=embedding,
                metadata={
                    "name": facility.name,
                    "type": facility.type.value,
                    "postcode": facility.location.postcode,
                    "services": facility.key_services
                }
            )
    
    def _apply_filters(
        self,
        facilities: List[Facility],
        filters: SearchFilters
    ) -> List[Facility]:
        """Apply search filters to facilities"""
        filtered = facilities
        
        # Filter by facility type
        if filters.facility_types:
            filtered = [
                f for f in filtered
                if f.type in filters.facility_types
            ]
        
        # Filter by open status
        if filters.open_now:
            filtered = [
                f for f in filtered
                if f.is_open is True
            ]
        
        # Filter by distance
        if filters.max_distance_km:
            filtered = [
                f for f in filtered
                if f.distance_km and f.distance_km <= filters.max_distance_km
            ]
        
        # Filter by rating
        if filters.min_rating:
            filtered = [
                f for f in filtered
                if f.rating and f.rating >= filters.min_rating
            ]
        
        return filtered
    
    def _map_facility_type(self, type_str: Optional[str]) -> Optional[FacilityType]:
        """Map string to FacilityType enum"""
        if not type_str:
            return None
        
        try:
            return FacilityType(type_str)
        except ValueError:
            return None
    
    def _generate_suggested_filters(
        self,
        facilities: List[Facility],
        current_filters: Optional[SearchFilters]
    ) -> List[str]:
        """Generate suggested filters based on results"""
        suggestions = []
        
        # Check if there are 24-hour options
        if any(f.key_services and "24" in str(f.key_services) for f in facilities):
            suggestions.append("24 hour service")
        
        # Check facility types in results
        types_in_results = set(f.type.value for f in facilities)
        if len(types_in_results) > 1:
            suggestions.append("Filter by type")
        
        # Check if open now filter would help
        open_count = sum(1 for f in facilities if f.is_open)
        if open_count < len(facilities) and open_count > 0:
            suggestions.append("Open now")
        
        return suggestions[:3]
    
    def _generate_related_searches(
        self,
        query: Optional[str],
        service_intents: List[str]
    ) -> List[str]:
        """Generate related search suggestions"""
        related = []
        
        if not query:
            return [
                "Pharmacies open now",
                "GP surgeries near me",
                "24 hour pharmacy"
            ]
        
        # Based on query
        query_lower = query.lower()
        
        if "pharmacy" in query_lower:
            related.extend([
                "24 hour pharmacy",
                "Pharmacy with prescriptions",
                "Boots pharmacy near me"
            ])
        elif "gp" in query_lower or "doctor" in query_lower:
            related.extend([
                "GP accepting new patients",
                "Walk-in centre near me",
                "Urgent care"
            ])
        
        # Based on service intents
        for intent in service_intents:
            if intent == "flu vaccination":
                related.append("Pharmacies offering flu jab")
            elif intent == "blood test":
                related.append("Where to get blood test")
        
        return related[:3]


# Singleton instance
_ai_search_service: Optional[AISearchService] = None

def get_ai_search_service() -> AISearchService:
    """Get or create AI search service instance"""
    global _ai_search_service
    if _ai_search_service is None:
        _ai_search_service = AISearchService()
    return _ai_search_service
