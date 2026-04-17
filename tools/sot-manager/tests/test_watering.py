from pathlib import Path
import sys, json, tempfile
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import add_watering_event_to_payload


def _payload_with_plants() -> dict:
    return {
        "balcony": {"name": "Test", "location": "x", "orientation": "south"},
        "planters": [
            {
                "folder_name": "אדנית 1",
                "order_index": 1,
                "location_description": None,
                "plants": [
                    {
                        "folder_name": "חרצית",
                        "name_en": "Chrysanthemum",
                        "name_he": "חרצית",
                        "slug": "chrysanthemum-p1",
                        "species": "Chrysanthemum morifolium",
                        "position_index": 0,
                        "position_label": "ימין",
                        "planted_date": None,
                        "watering_events": ["2026-04-04"],
                    }
                ],
            }
        ],
        "standalone_plants": [
            {
                "folder_name": "עץ",
                "name_en": "Tree",
                "name_he": "עץ",
                "slug": "tree",
                "species": "Olea europaea",
                "position_index": 0,
                "position_label": "מרכז",
                "planted_date": None,
                "watering_events": [],
            }
        ],
    }


def test_adds_watering_event_to_planter_plant():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1"], iso_date="2026-04-17")
    events = payload["planters"][0]["plants"][0]["watering_events"]
    assert "2026-04-17" in events


def test_adds_watering_event_to_standalone_plant():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["tree"], iso_date="2026-04-17")
    events = payload["standalone_plants"][0]["watering_events"]
    assert "2026-04-17" in events


def test_deduplicates_existing_event():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1"], iso_date="2026-04-04")
    events = payload["planters"][0]["plants"][0]["watering_events"]
    assert events.count("2026-04-04") == 1


def test_adds_to_multiple_plants():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["chrysanthemum-p1", "tree"], iso_date="2026-04-17")
    assert "2026-04-17" in payload["planters"][0]["plants"][0]["watering_events"]
    assert "2026-04-17" in payload["standalone_plants"][0]["watering_events"]


def test_unknown_slug_is_silently_skipped():
    payload = _payload_with_plants()
    add_watering_event_to_payload(payload, slugs=["does-not-exist"], iso_date="2026-04-17")
    assert payload["planters"][0]["plants"][0]["watering_events"] == ["2026-04-04"]
