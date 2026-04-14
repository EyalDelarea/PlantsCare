from __future__ import annotations

import json
from pathlib import Path

from app.models import CareProfile, DailyLog, PhotoEntry, Plant, Planter, WateringEvent
from seed.loader import run


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(
        self,
        key: str,
        data: bytes,
        *,
        content_type: str = "application/octet-stream",
        metadata=None,
    ):
        self.objects[key] = data
        return {"key": key, "content_type": content_type, "metadata": metadata or {}}

    def delete(self, key: str) -> None:
        self.objects.pop(key, None)


def _write_file(path: Path, contents: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(contents)


def _write_source_of_truth(root: Path) -> None:
    payload = {
        "balcony": {
            "name": "My Balcony",
            "location": "Tel Aviv",
            "orientation": "south",
        },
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
                        "planted_date": "2026-04-07",
                        "watering_events": ["2026-04-07", "2026-04-09"],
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
                "species": "Brachychiton populneus",
                "position_index": 0,
                "position_label": "מרכז",
                "planted_date": None,
                "watering_events": ["2026-04-14"],
            }
        ],
    }

    (root / "plants.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    _write_file(root / "אדנית 1" / "חרצית" / "7.4" / "photo.jpg", b"photo-one")
    _write_file(root / "אדנית 1" / "חרצית" / "9.4" / "photo-2.png", b"photo-two")
    _write_file(root / "עץ" / "14.4" / "tree.jpg", b"photo-three")


def test_loader_seeds_source_of_truth(db, tmp_path):
    source_root = tmp_path / "BalconyPhotos"
    source_root.mkdir()
    _write_source_of_truth(source_root)
    storage = FakeStorage()

    summary = run(db, source_root=source_root, storage=storage, current_year=2026)

    assert summary.planter_count == 1
    assert summary.plant_count == 2
    assert summary.photo_count == 3
    assert summary.daily_log_count == 3
    assert summary.watering_event_count == 3

    planters = db.query(Planter).order_by(Planter.id.asc()).all()
    assert [planter.name for planter in planters] == ["אדנית 1"]

    plants = {plant.slug: plant for plant in db.query(Plant).order_by(Plant.slug.asc()).all()}
    assert plants["chrysanthemum-p1"].planter_id == planters[0].id
    assert plants["tree"].planter_id is None
    assert plants["chrysanthemum-p1"].planted_at.isoformat() == "2026-04-07"

    care_profiles = {profile.species: profile for profile in db.query(CareProfile).all()}
    assert care_profiles["Chrysanthemum morifolium"].watering == "מצע לח באופן עקבי"
    assert care_profiles["Brachychiton populneus"].light == "שמש מלאה"

    photo_entries = db.query(PhotoEntry).order_by(PhotoEntry.capture_date.asc(), PhotoEntry.id.asc()).all()
    assert [photo.storage_key for photo in photo_entries] == [
        "אדנית-1/chrysanthemum-p1/2026-04-07/photo.jpg",
        "אדנית-1/chrysanthemum-p1/2026-04-09/photo-2.png",
        "tree/2026-04-14/tree.jpg",
    ]
    assert all(photo.image_url.startswith("/api/backend/photos/") for photo in photo_entries)
    assert photo_entries[-1].planter_id is None
    assert set(storage.objects) == {
        "אדנית-1/chrysanthemum-p1/2026-04-07/photo.jpg",
        "אדנית-1/chrysanthemum-p1/2026-04-09/photo-2.png",
        "tree/2026-04-14/tree.jpg",
    }

    daily_logs = {log.date.isoformat(): log for log in db.query(DailyLog).order_by(DailyLog.date.asc()).all()}
    assert sorted(daily_logs) == ["2026-04-07", "2026-04-09", "2026-04-14"]
    assert {plant.slug for plant in daily_logs["2026-04-14"].plants} == {"tree"}

    watering_events = db.query(WateringEvent).order_by(WateringEvent.date.asc(), WateringEvent.id.asc()).all()
    assert [event.date.isoformat() for event in watering_events] == ["2026-04-07", "2026-04-09", "2026-04-14"]
    assert watering_events[-1].planter_id is None
