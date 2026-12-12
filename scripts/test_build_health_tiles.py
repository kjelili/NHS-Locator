import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(__file__))
from build_health_tiles import build, osm_identity, tile_key  # noqa: E402


def feature(fid, geometry, **tags):
    return {"type": "Feature", "id": fid, "geometry": geometry, "properties": tags}


def test_build_writes_overpass_style_tiles():
    features = [
        feature("n1", {"type": "Point", "coordinates": [-1.6131, 54.9707]},
                amenity="pharmacy", name="Test Pharmacy", phone="0191 000", opening_hours="Mo-Fr 09:00-17:00",
                **{"addr:postcode": "NE1 8ST", "fixme": "drop me"}),
        feature("a20", {"type": "Polygon", "coordinates": [[[-1.60, 54.97], [-1.59, 54.97], [-1.59, 54.98], [-1.60, 54.98], [-1.60, 54.97]]]},
                amenity="hospital", name="Test Hospital"),
        feature("n2", {"type": "Point", "coordinates": [-1.61, 54.97]}, amenity="bench"),  # not health
        feature("w9", {"type": "LineString", "coordinates": [[-1.61, 54.97], [-1.62, 54.97]]},
                emergency="yes", name="Mare Street"),  # emergency-access road, not A&E
        feature("n1", {"type": "Point", "coordinates": [-1.6131, 54.9707]}, amenity="pharmacy"),  # duplicate
    ]
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "in.geojsonseq")
        with open(src, "w") as f:
            for feat in features:
                f.write("\x1e" + json.dumps(feat) + "\n")
        index = build(src, tmp)
        assert index["count"] == 2
        key = tile_key(54.9707, -1.6131)
        assert key in index["tiles"]
        with open(os.path.join(tmp, "tiles", f"{key}.json")) as f:
            elements = json.load(f)["elements"]
        node = next(e for e in elements if e["type"] == "node")
        way = next(e for e in elements if e["type"] == "way")
        assert node["lat"] == 54.9707 and node["tags"]["phone"] == "0191 000"
        assert "fixme" not in node["tags"]
        assert way["id"] == 10 and abs(way["center"]["lat"] - 54.974) < 0.01


def test_osm_identity_handles_osmium_area_ids():
    assert osm_identity({"id": "n5"}) == ("node", 5)
    assert osm_identity({"id": "a20"}) == ("way", 10)
    assert osm_identity({"id": "a21"}) == ("relation", 10)
    assert osm_identity({"id": "x"}) is None


def test_build_keeps_defibrillators_and_flags_them():
    features = [
        feature("n5", {"type": "Point", "coordinates": [-1.6131, 54.9707]},
                emergency="defibrillator", access="yes", indoor="no",
                **{"defibrillator:location": "On the wall by the main door", "survey:date": "2024"}),
        feature("n6", {"type": "Point", "coordinates": [-1.6131, 54.9708]}, amenity="pharmacy", name="P"),
    ]
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "in.geojsonseq")
        with open(src, "w") as f:
            for feat in features:
                f.write("\x1e" + json.dumps(feat) + "\n")
        index = build(src, tmp)
        assert index["count"] == 2
        assert "defibrillator" in index["includes"]
        with open(os.path.join(tmp, "tiles", f"{tile_key(54.9707, -1.6131)}.json")) as f:
            aed = next(e for e in json.load(f)["elements"] if e["id"] == 5)
        assert aed["tags"]["defibrillator:location"] == "On the wall by the main door"
        assert aed["tags"]["access"] == "yes" and "survey:date" not in aed["tags"]


def test_fill_postcodes_marks_estimates_and_survives_failures():
    from build_health_tiles import fill_postcodes
    els = [
        {"type": "node", "id": 1, "lat": 54.97, "lon": -1.61, "tags": {"amenity": "pharmacy", "addr:postcode": "NE1 7XF"}},
        {"type": "node", "id": 2, "lat": 54.97, "lon": -1.64, "tags": {"amenity": "pharmacy", "addr:street": "West Road"}},
        {"type": "way", "id": 3, "center": {"lat": 51.5, "lon": -0.12}, "tags": {"amenity": "dentist"}},
        {"type": "node", "id": 4, "lat": 60.0, "lon": -20.0, "tags": {"amenity": "pharmacy"}},  # at sea: no hit
    ]
    calls = []

    def fake(points):
        calls.append(points)
        table = {(54.97, -1.64): {"postcode": "NE4 9PY", "admin_district": "Newcastle upon Tyne"},
                 (51.5, -0.12): {"postcode": "SW1A 2JR", "admin_district": "Westminster"}}
        return [table.get(p) for p in points]

    stats = fill_postcodes(els, lookup=fake, batch=2)
    assert stats == {"missing": 3, "filled": 2, "failed": 0}
    assert all(len(c) <= 2 for c in calls)
    assert els[0]["tags"]["addr:postcode"] == "NE1 7XF" and "x:postcode_estimated" not in els[0]["tags"]
    assert els[1]["tags"]["addr:postcode"] == "NE4 9PY" and els[1]["tags"]["x:postcode_estimated"] == "yes"
    assert els[1]["tags"]["addr:city"] == "Newcastle upon Tyne"
    assert els[2]["tags"]["addr:postcode"] == "SW1A 2JR"
    assert "addr:postcode" not in els[3]["tags"]

    def broken(points):
        raise OSError("network down")
    more = [{"type": "node", "id": 9, "lat": 1.0, "lon": 1.0, "tags": {}}]
    assert fill_postcodes(more, lookup=broken, retries=0) == {"missing": 1, "filled": 0, "failed": 1}
