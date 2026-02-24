"""
NHS Locator API - Main Application
FastAPI backend for NHS healthcare facility finder
"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import time

from .config import get_settings
from .routers import (
    facilities_router,
    search_router,
    location_router,
    favorites_router
)


# Lifespan context manager for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle startup and shutdown events"""
    # Startup
    print("🏥 NHS Locator API starting up...")
    settings = get_settings()
    print(f"📍 Default location: {settings.default_latitude}, {settings.default_longitude}")
    
    # Pre-load AI models (optional, for faster first search)
    try:
        from .ai.embeddings import get_embedding_service
        embedding_service = get_embedding_service()
        _ = embedding_service.model  # Trigger lazy loading
        print("🤖 AI embedding model loaded")
    except Exception as e:
        print(f"⚠️ AI model pre-loading skipped: {e}")
    
    yield
    
    # Shutdown
    print("👋 NHS Locator API shutting down...")


# Create FastAPI app
settings = get_settings()

app = FastAPI(
    title="NHS Locator API",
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
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "https://nhs-locator.vercel.app",  # Production frontend
    ],
    allow_credentials=True,
    allow_methods=["*"],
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
        "name": "NHS Locator API",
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
            "nhs_api": "configured",
            "google_api": "configured",
        }
    }


# Error handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Handle unexpected errors"""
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
