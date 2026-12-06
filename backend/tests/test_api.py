from app.models.facility import Location
from app.services import geocoding


def test_app_starts_without_api_keys(client):
    """Missing keys must degrade features, not crash the app."""
    resp = client.get("/health")
    assert resp.status_code == 200
    services = resp.json()["services"]
    assert services["nhs_api"] == "not_configured"
    assert services["google_places"] == "not_configured"


def test_facility_types_list(client):
    resp = client.get("/api/facilities/types/list")
    assert resp.status_code == 200
    assert any(t["value"] == "pharmacy" for t in resp.json())


def test_validate_postcode(client):
    assert client.get("/api/location/validate-postcode", params={"postcode": "ne1 8st"}).json()["is_valid"]
    assert not client.get("/api/location/validate-postcode", params={"postcode": "hello"}).json()["is_valid"]


def test_search_with_unresolvable_postcode_is_an_error(client, monkeypatch):
    """Previously fell back to Newcastle silently, showing results for the wrong area."""

    async def no_location(self, address):
        return None

    monkeypatch.setattr(geocoding.GeocodingService, "geocode", no_location)
    resp = client.post("/api/search", json={"query": "pharmacy", "postcode": "ZZ99 9ZZ"})
    assert resp.status_code == 400


def test_search_uses_geocoded_postcode(client, monkeypatch):
    async def fake_geocode(self, address):
        return Location(latitude=51.5014, longitude=-0.1419, postcode="SW1A 1AA")

    monkeypatch.setattr(geocoding.GeocodingService, "geocode", fake_geocode)
    resp = client.post("/api/search", json={"query": "pharmacy", "postcode": "SW1A 1AA"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["facilities"] == []  # no upstream keys configured
