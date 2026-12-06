import os

import pytest

# Run tests with no real API keys so nothing reaches external services.
for key in ("NHS_API_KEY", "GOOGLE_PLACES_API_KEY", "GOOGLE_MAPS_API_KEY"):
    os.environ.pop(key, None)


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c
