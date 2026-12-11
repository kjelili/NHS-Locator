#!/usr/bin/env python3
"""
Build the UK health-locations snapshot that the app searches instead of
calling public Overpass servers on every search.

Input:  GeoJSON-sequence from `osmium export` of the filtered UK extract
        (see .github/workflows/health-data.yml).
Output: frontend/public/health-data/index.json
        frontend/public/health-data/tiles/<row>_<col>.json

Each tile holds Overpass-style elements ({type, id, lat/lon or center, tags})
so the app's existing parser reads them unchanged.

Usage: python scripts/build_health_tiles.py health.geojsonseq frontend/public/health-data
"""
import json
import math
import os
import shutil
import sys
from datetime import datetime, timezone

TILE_LAT = 0.2   # ~22 km
TILE_LON = 0.3   # ~20 km at UK latitudes

# Only the tags the app reads (keeps tiles small)
KEEP_TAGS = {
    "name", "name:en", "amenity", "healthcare", "healthcare:speciality", "shop",
    "emergency", "social_facility", "dispensing", "brand", "operator",
    "phone", "contact:phone", "website", "contact:website", "opening_hours",
    "wheelchair", "parking", "parking:surface", "nhs_url",
    "addr:housenumber", "addr:street", "addr:suburb", "addr:town", "addr:city", "addr:postcode",
    # defibrillators
    "defibrillator:location", "access", "indoor",
}

# Optional data sets the app checks for before trusting the snapshot for them
INCLUDES = ["defibrillator"]

# Same selection as the app's live Overpass query
AMENITIES = {"pharmacy", "doctors", "dentist", "optician", "hospital", "clinic",
             "ambulance_station", "nursing_home", "social_facility"}
SHOPS = {"optician", "chemist"}


def wanted(tags: dict) -> bool:
    return (
        tags.get("amenity") in AMENITIES
        or tags.get("shop") in SHOPS
        or tags.get("emergency") in ("ambulance_station", "defibrillator")
        # emergency=yes on its own is also used for roads ("emergency access"):
        # it only marks a health service on something that's already one.
        or "healthcare" in tags
    )


def centroid(geometry: dict):
    """Rough centre of a point/line/polygon: the mean of its outer coordinates."""
    gtype, coords = geometry.get("type"), geometry.get("coordinates")
    if not coords:
        return None
    if gtype == "Point":
        return coords[1], coords[0]
    if gtype == "LineString":
        pts = coords
    elif gtype == "Polygon":
        pts = coords[0]
    elif gtype == "MultiPolygon":
        pts = [p for poly in coords for p in poly[0]]
    else:
        return None
    if not pts:
        return None
    return sum(p[1] for p in pts) / len(pts), sum(p[0] for p in pts) / len(pts)


def osm_identity(feature: dict):
    """(type, id) from osmium's --add-unique-id=type_id ('n123', 'w456', 'r789', 'a246')."""
    raw = str(feature.get("id") or feature.get("properties", {}).get("@id") or "")
    if len(raw) < 2 or not raw[1:].isdigit():
        return None
    prefix, num = raw[0], int(raw[1:])
    if prefix == "n":
        return "node", num
    if prefix == "w":
        return "way", num
    if prefix == "r":
        return "relation", num
    if prefix == "a":  # osmium area id: even = from way, odd = from relation
        return ("way", num // 2) if num % 2 == 0 else ("relation", (num - 1) // 2)
    return None


def tile_key(lat: float, lon: float) -> str:
    return f"{math.floor(lat / TILE_LAT)}_{math.floor(lon / TILE_LON)}"


def build(src_path: str, out_dir: str) -> dict:
    tiles: dict = {}
    seen = set()
    total = 0
    with open(src_path, encoding="utf-8") as src:
        for line in src:
            line = line.strip().lstrip("\x1e")  # geojsonseq record separator
            if not line:
                continue
            feature = json.loads(line)
            props = feature.get("properties") or {}
            tags = {k: v for k, v in props.items() if not k.startswith("@")}
            if not wanted(tags):
                continue
            ident = osm_identity(feature)
            centre = centroid(feature.get("geometry") or {})
            if not ident or not centre or ident in seen:
                continue
            seen.add(ident)
            lat, lon = round(centre[0], 5), round(centre[1], 5)
            el = {"type": ident[0], "id": ident[1],
                  "tags": {k: v for k, v in tags.items() if k in KEEP_TAGS}}
            if ident[0] == "node":
                el["lat"], el["lon"] = lat, lon
            else:
                el["center"] = {"lat": lat, "lon": lon}
            tiles.setdefault(tile_key(lat, lon), []).append(el)
            total += 1

    tiles_dir = os.path.join(out_dir, "tiles")
    if os.path.isdir(tiles_dir):
        shutil.rmtree(tiles_dir)
    os.makedirs(tiles_dir, exist_ok=True)
    for key, elements in tiles.items():
        elements.sort(key=lambda e: (e["type"], e["id"]))  # stable output = small git diffs
        with open(os.path.join(tiles_dir, f"{key}.json"), "w", encoding="utf-8") as f:
            json.dump({"elements": elements}, f, separators=(",", ":"), ensure_ascii=False)

    index = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "OpenStreetMap contributors (ODbL), via Geofabrik united-kingdom extract",
        "tile_lat": TILE_LAT,
        "tile_lon": TILE_LON,
        "count": total,
        "includes": INCLUDES,
        "tiles": sorted(tiles),
    }
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=1)
    return index


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    result = build(sys.argv[1], sys.argv[2])
    print(f"Wrote {result['count']} facilities in {len(result['tiles'])} tiles")
    if result["count"] < 1000:
        sys.exit("Suspiciously few facilities; refusing to publish this snapshot")
