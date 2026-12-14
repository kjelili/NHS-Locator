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
import re
import sys
import time
import zlib
import urllib.request
from concurrent.futures import ThreadPoolExecutor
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
    # filled in from postcodes.io when OSM has no postcode (see fill_postcodes)
    "x:postcode_estimated", "x:city_estimated",
    # sites added from NHS ODS (see nhs_urgent_sites)
    "ref:ods", "x:source", "x:checked", "description",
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


POSTCODES_IO = "https://api.postcodes.io/postcodes"
USER_AGENT = "MyCareLocator snapshot builder (+https://www.mycarelocator.com)"


def postcodes_io_bulk(points):
    """Nearest postcode for each (lat, lon), via postcodes.io bulk reverse geocoding
    (max 100 points per request). Returns one result dict or None per point."""
    body = json.dumps({"geolocations": [
        {"longitude": lon, "latitude": lat, "radius": 300, "limit": 1} for lat, lon in points
    ]}).encode()
    req = urllib.request.Request(POSTCODES_IO, data=body, method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    out = []
    for item in data.get("result") or []:
        hits = (item or {}).get("result") or []
        out.append(hits[0] if hits else None)
    return out


def element_point(el):
    if "lat" in el:
        return el["lat"], el["lon"]
    return el["center"]["lat"], el["center"]["lon"]


def fill_postcodes(elements, lookup=postcodes_io_bulk, batch=100, workers=4, retries=2):
    """Give elements without addr:postcode the nearest postcode (marked as estimated,
    so the app can say so and won't use it to tell duplicates apart). Never raises:
    a failed batch just leaves those elements without a postcode."""
    todo = [e for e in elements if not e["tags"].get("addr:postcode")]
    batches = [todo[i:i + batch] for i in range(0, len(todo), batch)]

    def run(chunk):
        for attempt in range(retries + 1):
            try:
                return chunk, lookup([element_point(e) for e in chunk])
            except Exception as exc:  # network, HTTP 5xx, bad JSON
                if attempt == retries:
                    print(f"postcodes.io batch failed: {exc}", file=sys.stderr)
                    return chunk, None
                time.sleep(2 * (attempt + 1))

    filled = failed = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for chunk, hits in pool.map(run, batches):
            if hits is None or len(hits) != len(chunk):
                failed += len(chunk)
                continue
            for el, hit in zip(chunk, hits):
                if not hit or not hit.get("postcode"):
                    continue
                tags = el["tags"]
                tags["addr:postcode"] = hit["postcode"]
                tags["x:postcode_estimated"] = "yes"
                place = hit.get("admin_district")
                if place and not any(tags.get(k) for k in ("addr:city", "addr:town", "addr:suburb")):
                    tags["addr:city"] = place
                    tags["x:city_estimated"] = "yes"
                filled += 1
    return {"missing": len(todo), "filled": filled, "failed": failed}


ORD = "https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations"
# Urgent treatment centres, walk-in centres and minor injuries units are thin in
# OpenStreetMap (none in the North East), so add them from NHS ODS (England).
URGENT_QUERIES = [
    "Name=URGENT%20TREATMENT", "Name=URGENT%20CARE", "Name=WALK%20IN", "Name=WALK-IN",
    "Name=WIC", "Name=MINOR%20INJUR", "NonPrimaryRoleId=RO87",
]
URGENT_NAME = re.compile(r"URGENT TREATMENT|URGENT CARE|WALK[ -]?IN|\bWIC\b|MINOR INJUR")
# Prescribing accounts and in-hours GP services that aren't places to turn up to
NOT_A_SITE = re.compile(r"IN[- ]HOURS|\bPLT\b|OUT OF HOURS|\bOOH\b|PRESCRIB|PHARMACY|DENTAL|\bGP\b(?!.*WIC)|\bCCG\b|\bICB\b|DIRECTORATE|CORPORATE")
SITE_ROLES = ("RO198", "RO176")  # NHS trust sites and independent-sector sites have the public names


def http_json(url, data=None):
    req = urllib.request.Request(url, data=data, headers={
        "Accept": "application/json", "User-Agent": USER_AGENT,
        **({"Content-Type": "application/json"} if data else {})})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)


def postcodes_io_lookup(postcodes):
    """{postcode: (lat, lon)} for up to 100 postcodes per request."""
    out = {}
    for i in range(0, len(postcodes), 100):
        data = http_json("https://api.postcodes.io/postcodes",
                         json.dumps({"postcodes": postcodes[i:i + 100]}).encode())
        for row in data.get("result") or []:
            r = (row or {}).get("result")
            if r and r.get("latitude") is not None:
                out[row["query"].upper()] = (r["latitude"], r["longitude"])
    return out


def tidy_site_name(name, town):
    n = re.sub(r"\(WIC\)", "", name)
    n = re.sub(r"\bWIC\b", "WALK-IN CENTRE", n)
    n = re.sub(r"\bRD\b", "ROAD", n)
    n = re.sub(r"\s+", " ", n).strip(" -")
    n = " ".join(w.capitalize() if not re.match(r"^(NHS|UTC|MIU|UK)$", w) else w for w in n.split(" "))
    n = re.sub(r"(?<=-)([a-z])", lambda m: m.group(1).upper(), n)  # Walk-In -> Walk-In
    n = n.replace("Walk-In", "Walk-in")
    if re.fullmatch(r"(Urgent Treatment Centre|Walk-in Centre|Minor Injuries Unit|Urgent Care Centre)", n) and town:
        n = f"{n}, {town.title()}"
    return n


def nhs_urgent_sites(fetch=http_json, geocode=postcodes_io_lookup, workers=4):
    """Active urgent treatment / walk-in / minor injuries sites from NHS ODS, as
    snapshot elements. One per postcode (trust or independent sites preferred, as
    those carry the public name). Never raises: returns [] if ODS is unavailable."""
    try:
        found = {}
        for q in URGENT_QUERIES:
            data = fetch(f"{ORD}?{q}&Status=Active&Limit=1000") or {}
            for o in data.get("Organisations") or []:
                name, pc = (o.get("Name") or "").upper(), (o.get("PostCode") or "").upper().strip()
                if not pc or not URGENT_NAME.search(name) or NOT_A_SITE.search(name):
                    continue
                rank = (0 if o.get("PrimaryRoleId") in SITE_ROLES else 1,
                        0 if "URGENT TREATMENT" in name else 1)
                if pc not in found or rank < found[pc][0]:
                    found[pc] = (rank, o)

        def detail(o):
            try:
                return o, (fetch(f"{ORD}/{o['OrgId']}") or {}).get("Organisation") or {}
            except Exception:
                return o, {}

        with ThreadPoolExecutor(max_workers=workers) as pool:
            details = list(pool.map(detail, [v[1] for v in found.values()]))
        where = geocode(sorted(found.keys()))
        elements = []
        for o, d in details:
            pc = o["PostCode"].upper().strip()
            if pc not in where:
                continue
            loc = (d.get("GeoLoc") or {}).get("Location") or {}
            town = loc.get("Town") or ""
            tags = {
                "healthcare": "urgent_care",
                "name": tidy_site_name(o["Name"], town),
                "addr:postcode": pc,
                "ref:ods": o["OrgId"],
                "x:source": "nhs_ods",
            }
            if loc.get("AddrLn1"):
                tags["addr:street"] = loc["AddrLn1"].title()
            if town:
                tags["addr:city"] = town.title()
            tel = next((c.get("value") for c in ((d.get("Contacts") or {}).get("Contact") or []) if c.get("type") == "tel"), None)
            if tel:
                tags["phone"] = tel
            lat, lon = where[pc]
            elements.append({"type": "node", "id": 9_000_000_000_000 + zlib.crc32(o["OrgId"].encode()),
                             "lat": round(lat, 6), "lon": round(lon, 6), "tags": tags})
        return elements
    except Exception as exc:
        print(f"NHS urgent sites skipped: {exc}", file=sys.stderr)
        return []


VERIFIED_URGENT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "urgent_care_verified.json")


def apply_verified_urgent(elements, verified, geocode=postcodes_io_lookup):
    """Fill NHS urgent sites from hand-checked trust pages (phone, hours, street),
    matched by postcode; add any site ODS doesn't list. Returns the new list.
    Verified details win, since they come from the provider's own page."""
    norm = lambda pc: (pc or "").upper().replace(" ", "")
    by_pc = {norm(e["tags"].get("addr:postcode")): e for e in elements}
    missing = [v for v in verified if norm(v["postcode"]) not in by_pc]
    try:
        where = geocode([v["postcode"].upper() for v in missing]) if missing else {}
    except Exception as exc:
        print(f"Verified urgent sites: geocoding failed ({exc}); adding none", file=sys.stderr)
        where = {}
    out = list(elements)
    for v in verified:
        tags = by_pc.get(norm(v["postcode"]), {}).get("tags")
        if tags is None:
            pos = where.get(v["postcode"].upper())
            if not pos:
                continue
            el = {"type": "node", "id": 9_100_000_000_000 + zlib.crc32(v["postcode"].encode()),
                  "lat": round(pos[0], 6), "lon": round(pos[1], 6),
                  "tags": {"healthcare": "urgent_care", "name": v["name"], "addr:postcode": v["postcode"].upper()}}
            out.append(el)
            tags = el["tags"]
        tags["name"] = v.get("name") or tags.get("name")
        for key, tag in (("street", "addr:street"), ("city", "addr:city"), ("phone", "phone"),
                         ("opening_hours", "opening_hours"), ("note", "description")):
            if v.get(key):
                tags[tag] = v[key]
        tags["x:source"] = v["source"]
        tags["x:checked"] = v["checked"]
    return out


def tile_key(lat: float, lon: float) -> str:
    return f"{math.floor(lat / TILE_LAT)}_{math.floor(lon / TILE_LON)}"


def build(src_path: str, out_dir: str, fill=None, extra_sites=None) -> dict:
    """fill: a postcode-filling function (fill_postcodes in production), or None.
    extra_sites: a function returning extra elements (nhs_urgent_sites in production), or None."""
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

    nhs_added = 0
    if extra_sites:
        for el in extra_sites():
            tiles.setdefault(tile_key(el["lat"], el["lon"]), []).append(el)
            nhs_added += 1
            total += 1
        print(f"NHS urgent care sites added: {nhs_added}")

    postcode_stats = None
    if fill:
        postcode_stats = fill([el for els in tiles.values() for el in els])
        print(f"Postcodes: {postcode_stats['filled']} of {postcode_stats['missing']} missing filled "
              f"({postcode_stats['failed']} failed)")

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
        "includes": INCLUDES + (["nhs_urgent_care"] if nhs_added else []),
        "nhs_urgent_sites": nhs_added,
        "postcodes_filled": postcode_stats["filled"] if postcode_stats else 0,
        "tiles": sorted(tiles),
    }
    with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=1)
    return index


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    use_fill = os.environ.get("FILL_POSTCODES") == "1"
    use_nhs = os.environ.get("ADD_NHS_URGENT") == "1"

    def urgent_sites():
        with open(VERIFIED_URGENT, encoding="utf-8") as f:
            verified = json.load(f)["sites"]
        return apply_verified_urgent(nhs_urgent_sites(), verified)

    result = build(sys.argv[1], sys.argv[2], fill=fill_postcodes if use_fill else None,
                   extra_sites=urgent_sites if use_nhs else None)
    print(f"Wrote {result['count']} facilities in {len(result['tiles'])} tiles")
    if result["count"] < 1000:
        sys.exit("Suspiciously few facilities; refusing to publish this snapshot")
