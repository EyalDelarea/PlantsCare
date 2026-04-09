from __future__ import annotations

from app.api import photos as photos_api
from app.api.photos import get_storage
from app.main import app
from app.models import AIAnalysis, PhotoEntry, PlantStatusHistory
from app.tasks import analysis as analysis_tasks

from .test_api_read import seed_contract_data


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.deleted: list[str] = []

    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(self, key: str, data: bytes, *, content_type: str = "application/octet-stream", metadata=None):
        self.objects[key] = data
        return {"key": key, "content_type": content_type, "metadata": metadata or {}}

    def build_thumbnail_key(self, source_key: str) -> str:
        if "." not in source_key:
            return f"{source_key}-thumb"
        stem, suffix = source_key.rsplit(".", 1)
        return f"{stem}-thumb.{suffix}"

    def download_bytes(self, key: str) -> bytes:
        return self.objects[key]

    def delete(self, key: str) -> None:
        self.deleted.append(key)
        self.objects.pop(key, None)


def sample_png_bytes() -> bytes:
    return b"fake-png-bytes"


def test_upload_photos_persists_entries_and_streams_assets(client, db, monkeypatch):
    seed_contract_data(db)
    fake_storage = FakeStorage()
    dispatched: list[int] = []
    app.dependency_overrides[get_storage] = lambda: fake_storage
    monkeypatch.setattr(photos_api, "_thumbnail_bytes", lambda data: b"fake-thumbnail")
    monkeypatch.setattr(analysis_tasks.run_analysis, "delay", lambda analysis_id: dispatched.append(analysis_id))

    try:
        response = client.post(
            "/api/photos",
            data={
                "daily_log_id": "1",
                "plant_id": "1",
                "planter_id": "1",
                "capture_date": "2026-04-06",
                "view_type": "wide",
            },
            files=[
                ("files", ("review-1.png", sample_png_bytes(), "image/png")),
                ("files", ("review-2.png", sample_png_bytes(), "image/png")),
            ],
        )

        assert response.status_code == 201
        body = response.json()
        assert len(body) == 2
        assert body[0]["image_url"].startswith("/api/backend/photos/5/image?v=")
        assert body[0]["thumbnail_url"].startswith("/api/backend/photos/5/thumbnail?v=")

        photos = db.query(PhotoEntry).order_by(PhotoEntry.id.asc()).all()
        assert len(photos) == 6
        assert photos[-1].daily_log_id == 1
        assert photos[-1].plant_id == 1
        assert photos[-1].thumbnail_key is not None

        latest_analysis = (
            db.query(AIAnalysis)
            .filter(AIAnalysis.plant_id == 1, AIAnalysis.daily_log_id == 1)
            .order_by(AIAnalysis.id.desc())
            .first()
        )
        assert latest_analysis is not None
        assert latest_analysis.ai_summary is not None
        assert "סקירה" in latest_analysis.ai_summary
        assert latest_analysis.follow_up_questions == []
        assert latest_analysis.status == "pending"
        assert dispatched == [latest_analysis.id]
        assert body[0]["analysis_id"] == latest_analysis.id
        assert body[1]["analysis_id"] == latest_analysis.id

        latest_status = (
            db.query(PlantStatusHistory)
            .filter(PlantStatusHistory.plant_id == 1, PlantStatusHistory.source == "upload")
            .order_by(PlantStatusHistory.id.desc())
            .first()
        )
        assert latest_status is not None
        assert latest_status.status == "מעקב"
        assert latest_status.label == "סקירה ראשונית"

        image_response = client.get("/api/photos/5/image")
        assert image_response.status_code == 200
        assert image_response.headers["cache-control"] == "private, no-store, max-age=0"
        assert image_response.headers["content-type"] == "image/png"

        thumbnail_response = client.get("/api/photos/5/thumbnail")
        assert thumbnail_response.status_code == 200
        assert thumbnail_response.headers["content-type"] == "image/jpeg"
    finally:
        app.dependency_overrides.pop(get_storage, None)


def test_upload_photos_rejects_mismatched_planter(client, db):
    seed_contract_data(db)
    fake_storage = FakeStorage()
    app.dependency_overrides[get_storage] = lambda: fake_storage

    try:
        response = client.post(
            "/api/photos",
            data={
                "daily_log_id": "1",
                "plant_id": "1",
                "planter_id": "2",
            },
            files=[("files", ("review.png", sample_png_bytes(), "image/png"))],
        )

        assert response.status_code == 400
        assert response.json()["detail"] == "Plant and planter do not match"
    finally:
        app.dependency_overrides.pop(get_storage, None)


def test_upload_photos_supports_orphan_entries_before_log_finalize(client, db, monkeypatch):
    seed_contract_data(db)
    fake_storage = FakeStorage()
    dispatched: list[int] = []
    app.dependency_overrides[get_storage] = lambda: fake_storage
    monkeypatch.setattr(photos_api, "_thumbnail_bytes", lambda data: b"fake-thumbnail")
    monkeypatch.setattr(analysis_tasks.run_analysis, "delay", lambda analysis_id: dispatched.append(analysis_id))

    try:
        response = client.post(
            "/api/photos",
            data={
                "plant_id": "1",
                "planter_id": "1",
                "capture_date": "2026-04-07",
                "view_type": "wide",
            },
            files=[("files", ("orphan.png", sample_png_bytes(), "image/png"))],
        )

        assert response.status_code == 201
        body = response.json()
        assert len(body) == 1
        assert body[0]["daily_log_id"] is None
        assert body[0]["thumbnail_url"].startswith("/api/backend/photos/")

        orphan = db.query(PhotoEntry).order_by(PhotoEntry.id.desc()).first()
        assert orphan is not None
        assert orphan.daily_log_id is None
        assert orphan.plant_id == 1
        assert orphan.planter_id == 1
        latest_analysis = (
            db.query(AIAnalysis)
            .filter(AIAnalysis.plant_id == 1, AIAnalysis.daily_log_id.is_(None))
            .order_by(AIAnalysis.id.desc())
            .first()
        )
        assert latest_analysis is not None
        assert latest_analysis.status == "pending"
        assert latest_analysis.photos == [orphan]
        assert body[0]["analysis_id"] == latest_analysis.id
        assert dispatched == [latest_analysis.id]
    finally:
        app.dependency_overrides.pop(get_storage, None)


def test_delete_photo_removes_it(client, db):
    seed_contract_data(db)
    fake_storage = FakeStorage()
    app.dependency_overrides[get_storage] = lambda: fake_storage

    try:
        # Fetch a known photo from seeded data (photo id=1, chrysanthemum-1.jpg)
        photo = db.query(PhotoEntry).order_by(PhotoEntry.id.asc()).first()
        assert photo is not None
        photo_id = photo.id

        response = client.delete(f"/api/photos/{photo_id}")
        assert response.status_code == 204

        # Photo should no longer exist in DB
        deleted = db.query(PhotoEntry).filter(PhotoEntry.id == photo_id).first()
        assert deleted is None

        # Attempting to fetch the same photo should return 404
        get_response = client.get(f"/api/photos/{photo_id}/image")
        assert get_response.status_code == 404
    finally:
        app.dependency_overrides.pop(get_storage, None)


def test_delete_photo_returns_404_for_missing(client, db):
    seed_contract_data(db)
    fake_storage = FakeStorage()
    app.dependency_overrides[get_storage] = lambda: fake_storage

    try:
        response = client.delete("/api/photos/99999")
        assert response.status_code == 404
        assert response.json()["detail"] == "Photo not found"
    finally:
        app.dependency_overrides.pop(get_storage, None)
