"""
CareLocator UK API - Main Application
FastAPI backend for NHS healthcare facility finder
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import logging
import time

from .config import get_settings
from .routers import (
    facilities_router,
    search_router,
    location_router,
    favorites_router
)


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("nhs_locator")


# Lifespan context manager for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle startup and shutdown events"""
    # Startup
    logger.info("CareLocator UK API starting up")
    settings = get_settings()
    logger.info("Default location: %s, %s", settings.default_latitude, settings.default_longitude)
    for name, ok in [
        ("NHS_API_KEY", settings.nhs_api_configured),
        ("GOOGLE_PLACES_API_KEY", settings.google_places_configured),
        ("GOOGLE_MAPS_API_KEY", settings.google_maps_configured),
    ]:
        if not ok:
            logger.warning("%s not set: dependent features are disabled", name)
    
    # Pre-load AI models (optional, for faster first search)
    try:
        from .ai.embeddings import get_embedding_service
        embedding_service = get_embedding_service()
        _ = embedding_service.model  # Trigger lazy loading
        logger.info("AI embedding model loaded")
    except Exception as e:
        logger.warning("AI model pre-loading skipped: %s", e)
    
    yield
    
    # Shutdown
    logger.info("CareLocator UK API shutting down")


# Create FastAPI app
settings = get_settings()

app = FastAPI(
    title="CareLocator UK API",
    description="""
    AI-powered NHS healthcare facility finder API.
    
    ## Features
    - 🔍 **AI Search**: Semantic search with typo correction
    - 📍 **Location**: Find facilities near any UK location
    - 🏥 **Facilities**: Pharmacies, GP surgeries, walk-in centres, and more
    - ⭐ **Favorites**: Save and manage favorite facilities
    
    ## Data Sources
    - NHS Digital APIs
    - Google Places API
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)


# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # no cookies/auth are used
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# Request timing middleware
@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    """Add X-Response-Time header to all responses"""
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Response-Time"] = f"{process_time:.3f}s"
    return response


# Include routers
app.include_router(facilities_router, prefix="/api")
app.include_router(search_router, prefix="/api")
app.include_router(location_router, prefix="/api")
app.include_router(favorites_router, prefix="/api")


# Root endpoint
@app.get("/")
async def root():
    """API root - returns basic info"""
    return {
        "name": "CareLocator UK API",
        "version": "1.0.0",
        "status": "healthy",
        "docs": "/docs",
        "endpoints": {
            "search": "/api/search",
            "facilities": "/api/facilities",
            "location": "/api/location",
            "favorites": "/api/favorites",
        }
    }


# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "services": {
            "api": "up",
            "nhs_api": "configured" if settings.nhs_api_configured else "not_configured",
            "google_places": "configured" if settings.google_places_configured else "not_configured",
            "google_maps": "configured" if settings.google_maps_configured else "not_configured",
        }
    }


# Error handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle unexpected errors"""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "detail": str(exc) if settings.debug else "An unexpected error occurred"
        }
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
