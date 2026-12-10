"""
User-related models for CareLocator UK
"""
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class UserPreferences(BaseModel):
    """User preferences for personalization"""
    preferred_facility_types: List[str] = []
    preferred_services: List[str] = []
    accessibility_needs: List[str] = []
    default_location: Optional[dict] = None
    default_radius_km: float = 10.0


class FavoriteItem(BaseModel):
    """A saved favorite facility"""
    facility_id: str
    facility_name: str
    facility_type: str
    added_at: datetime
    notes: Optional[str] = None


class SearchHistoryItem(BaseModel):
    """A search history entry"""
    query: str
    timestamp: datetime
    location: Optional[str] = None
    results_count: int = 0


class UserData(BaseModel):
    """User data stored locally or in database"""
    id: str
    preferences: UserPreferences = UserPreferences()
    favorites: List[FavoriteItem] = []
    search_history: List[SearchHistoryItem] = []
    created_at: datetime
    updated_at: datetime
