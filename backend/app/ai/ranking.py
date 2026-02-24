"""
ML-based Ranking Service
Ranks search results based on multiple factors
"""
import numpy as np
from typing import List, Dict, Any, Optional
from datetime import datetime
from ..models.facility import Facility, FacilityType
from ..models.search import SearchFilters


class RankingService:
    """Service for ML-based ranking of search results"""
    
    def __init__(self):
        # Feature weights (can be learned from user behavior)
        self.weights = {
            "distance": 0.35,      # Distance is most important
            "relevance": 0.25,    # Semantic relevance
            "open_status": 0.15,  # Currently open
            "rating": 0.10,       # User ratings
            "service_match": 0.10,  # Service availability
            "popularity": 0.05,   # Number of reviews
        }
        
        # Time-based adjustments
        self.time_adjustments = {
            "evening": {"open_status": 0.25, "distance": 0.25},  # After 6 PM, prioritize open places
            "weekend": {"open_status": 0.20, "distance": 0.30},  # Weekend, similar pattern
            "night": {"open_status": 0.35, "distance": 0.20},    # After 10 PM, heavily prioritize open
        }
    
    def rank(
        self,
        facilities: List[Facility],
        query: Optional[str] = None,
        semantic_scores: Optional[Dict[str, float]] = None,
        filters: Optional[SearchFilters] = None,
        user_preferences: Optional[Dict[str, Any]] = None
    ) -> List[Facility]:
        """
        Rank facilities using multiple signals
        
        Args:
            facilities: List of facilities to rank
            query: Original search query
            semantic_scores: Dict of facility_id -> semantic similarity score
            filters: Applied search filters
            user_preferences: User's historical preferences
            
        Returns:
            Sorted list of facilities
        """
        if not facilities:
            return []
        
        # Get current time context
        weights = self._get_time_adjusted_weights()
        
        # Calculate scores for each facility
        scored_facilities = []
        
        for facility in facilities:
            score = self._calculate_score(
                facility,
                weights,
                semantic_scores,
                filters,
                user_preferences
            )
            scored_facilities.append((facility, score))
        
        # Sort by score (descending)
        scored_facilities.sort(key=lambda x: x[1], reverse=True)
        
        return [f for f, _ in scored_facilities]
    
    def _calculate_score(
        self,
        facility: Facility,
        weights: Dict[str, float],
        semantic_scores: Optional[Dict[str, float]],
        filters: Optional[SearchFilters],
        user_preferences: Optional[Dict[str, Any]]
    ) -> float:
        """Calculate composite score for a facility"""
        scores = {}
        
        # Distance score (inverse - closer is better)
        if facility.distance_km is not None:
            # Sigmoid-like function: full score at 0km, 0.5 at 5km, low at 20km+
            distance_score = 1.0 / (1.0 + facility.distance_km / 5.0)
            scores["distance"] = distance_score
        else:
            scores["distance"] = 0.5  # Unknown distance
        
        # Semantic relevance score
        if semantic_scores and facility.id in semantic_scores:
            scores["relevance"] = semantic_scores[facility.id]
        else:
            scores["relevance"] = 0.5  # Neutral
        
        # Open status score
        if facility.is_open is not None:
            scores["open_status"] = 1.0 if facility.is_open else 0.2
        else:
            scores["open_status"] = 0.5  # Unknown
        
        # Rating score
        if facility.rating is not None:
            scores["rating"] = facility.rating / 5.0
        else:
            scores["rating"] = 0.6  # Assume decent rating if unknown
        
        # Service match score
        scores["service_match"] = self._calculate_service_match(facility, filters)
        
        # Popularity score (based on review count)
        if facility.total_reviews is not None:
            # Log scale for reviews
            scores["popularity"] = min(1.0, np.log1p(facility.total_reviews) / 7.0)
        else:
            scores["popularity"] = 0.3
        
        # Apply user preference boosts
        if user_preferences:
            preference_boost = self._apply_user_preferences(facility, user_preferences)
            for key in scores:
                scores[key] = min(1.0, scores[key] + preference_boost * 0.1)
        
        # Calculate weighted sum
        total_score = sum(
            scores.get(feature, 0.5) * weight
            for feature, weight in weights.items()
        )
        
        # Apply filter-based penalties
        if filters:
            total_score = self._apply_filter_penalties(total_score, facility, filters)
        
        return total_score
    
    def _get_time_adjusted_weights(self) -> Dict[str, float]:
        """Get weights adjusted for current time of day"""
        now = datetime.now()
        hour = now.hour
        weekday = now.weekday()
        
        weights = self.weights.copy()
        
        # Determine time period
        if hour >= 22 or hour < 6:
            adjustments = self.time_adjustments["night"]
        elif hour >= 18:
            adjustments = self.time_adjustments["evening"]
        elif weekday >= 5:  # Weekend
            adjustments = self.time_adjustments["weekend"]
        else:
            return weights  # Use default weights
        
        # Apply adjustments
        for feature, new_weight in adjustments.items():
            weights[feature] = new_weight
        
        # Renormalize weights
        total = sum(weights.values())
        return {k: v / total for k, v in weights.items()}
    
    def _calculate_service_match(
        self,
        facility: Facility,
        filters: Optional[SearchFilters]
    ) -> float:
        """Calculate how well facility services match filter requirements"""
        if not filters or not filters.services:
            return 0.7  # No service filter, neutral score
        
        if not facility.key_services:
            return 0.3  # No service info, low score
        
        # Count matching services
        facility_services_lower = [s.lower() for s in facility.key_services]
        filter_services_lower = [s.lower() for s in filters.services]
        
        matches = sum(
            1 for fs in filter_services_lower
            if any(fs in service for service in facility_services_lower)
        )
        
        if len(filters.services) > 0:
            return matches / len(filters.services)
        return 0.7
    
    def _apply_user_preferences(
        self,
        facility: Facility,
        preferences: Dict[str, Any]
    ) -> float:
        """Calculate boost based on user preferences"""
        boost = 0.0
        
        # Check preferred facility types
        preferred_types = preferences.get("preferred_facility_types", [])
        if facility.type.value in preferred_types:
            boost += 0.3
        
        # Check previously visited facilities
        visited_ids = preferences.get("visited_facility_ids", [])
        if facility.id in visited_ids:
            boost += 0.2
        
        # Check favorited facilities
        favorite_ids = preferences.get("favorite_ids", [])
        if facility.id in favorite_ids:
            boost += 0.4
        
        return min(1.0, boost)
    
    def _apply_filter_penalties(
        self,
        score: float,
        facility: Facility,
        filters: SearchFilters
    ) -> float:
        """Apply penalties for not meeting filter requirements"""
        penalty = 0.0
        
        # Open now filter
        if filters.open_now and facility.is_open is False:
            penalty += 0.5
        
        # Distance filter
        if filters.max_distance_km and facility.distance_km:
            if facility.distance_km > filters.max_distance_km:
                penalty += 0.4
        
        # Rating filter
        if filters.min_rating and facility.rating:
            if facility.rating < filters.min_rating:
                penalty += 0.2
        
        return max(0.0, score - penalty)
    
    def explain_ranking(
        self,
        facility: Facility,
        semantic_score: Optional[float] = None,
        filters: Optional[SearchFilters] = None
    ) -> Dict[str, Any]:
        """
        Explain why a facility received its ranking
        Useful for debugging and transparency
        """
        weights = self._get_time_adjusted_weights()
        
        explanation = {
            "facility_id": facility.id,
            "facility_name": facility.name,
            "factors": {}
        }
        
        # Distance
        if facility.distance_km is not None:
            distance_score = 1.0 / (1.0 + facility.distance_km / 5.0)
            explanation["factors"]["distance"] = {
                "raw_value": f"{facility.distance_km:.2f} km",
                "score": distance_score,
                "weight": weights["distance"],
                "contribution": distance_score * weights["distance"]
            }
        
        # Relevance
        if semantic_score is not None:
            explanation["factors"]["relevance"] = {
                "score": semantic_score,
                "weight": weights["relevance"],
                "contribution": semantic_score * weights["relevance"]
            }
        
        # Open status
        explanation["factors"]["open_status"] = {
            "is_open": facility.is_open,
            "score": 1.0 if facility.is_open else 0.2,
            "weight": weights["open_status"],
        }
        
        # Rating
        if facility.rating:
            explanation["factors"]["rating"] = {
                "rating": facility.rating,
                "total_reviews": facility.total_reviews,
                "score": facility.rating / 5.0,
                "weight": weights["rating"],
            }
        
        return explanation


# Singleton instance
_ranking_service: Optional[RankingService] = None

def get_ranking_service() -> RankingService:
    """Get or create ranking service instance"""
    global _ranking_service
    if _ranking_service is None:
        _ranking_service = RankingService()
    return _ranking_service
