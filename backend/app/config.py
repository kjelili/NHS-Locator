"""
Configuration settings for NHS Locator Backend
"""
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""
    
    # App settings
    app_name: str = "NHS Locator API"
    debug: bool = False
    api_prefix: str = "/api"
    
    # NHS Digital API
    nhs_api_key: str
    nhs_api_base_url: str = "https://api.nhs.uk/service-search"
    
    # Google APIs
    google_places_api_key: str
    google_maps_api_key: str
    google_geocoding_url: str = "https://maps.googleapis.com/maps/api/geocode/json"
    google_places_url: str = "https://maps.googleapis.com/maps/api/place"
    
    # Database
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/nhs_locator"
    
    # Redis
    redis_url: str = "redis://localhost:6379"
    cache_ttl: int = 3600  # 1 hour
    
    # AI/ML settings
    embedding_model: str = "all-MiniLM-L6-v2"
    similarity_threshold: float = 0.5
    max_search_results: int = 50
    
    # Default location (Newcastle upon Tyne)
    default_latitude: float = 54.9783
    default_longitude: float = -1.6178
    default_search_radius_km: float = 10.0
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()
