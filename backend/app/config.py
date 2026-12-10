"""
Configuration settings for CareLocator UK Backend
"""
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import List, Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""
    
    # App settings
    app_name: str = "CareLocator UK API"
    debug: bool = False
    api_prefix: str = "/api"
    
    # CORS origins allowed to call the API (JSON list in env, e.g. CORS_ORIGINS='["https://app.example"]')
    cors_origins: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "https://nhs-locator.vercel.app",
        "https://mycarelocator.com",
        "https://www.mycarelocator.com",
    ]

    # NHS Digital API (optional: features that need it are skipped when unset)
    nhs_api_key: str = ""
    nhs_api_base_url: str = "https://api.nhs.uk/service-search"
    
    # postcodes.io (free UK postcode lookup, no key required)
    postcodes_io_url: str = "https://api.postcodes.io"

    # Google APIs
    google_places_api_key: str = ""
    google_maps_api_key: str = ""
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
    
    # Timeout (seconds) for calls to upstream APIs
    upstream_timeout: float = 10.0

    @property
    def nhs_api_configured(self) -> bool:
        return bool(self.nhs_api_key)

    @property
    def google_places_configured(self) -> bool:
        return bool(self.google_places_api_key)

    @property
    def google_maps_configured(self) -> bool:
        return bool(self.google_maps_api_key)

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()
