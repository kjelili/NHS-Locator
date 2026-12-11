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
