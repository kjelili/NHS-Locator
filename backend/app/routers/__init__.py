from .facilities import router as facilities_router
from .search import router as search_router
from .location import router as location_router
from .favorites import router as favorites_router

__all__ = [
    "facilities_router",
    "search_router",
    "location_router",
    "favorites_router",
]
