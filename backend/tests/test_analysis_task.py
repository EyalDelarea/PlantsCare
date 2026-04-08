from __future__ import annotations

from datetime import date
from unittest.mock import MagicMock, patch

from sqlalchemy.orm import sessionmaker

from app.llm.base import AnalysisResult
from app.models import (
    AIAnalysis,
    Balcony,
    CareProfile,
    DailyLog,
    PhotoEntry,
    Plant,
    PlantStatusHistory,
    Planter,
    User,
    WateringEvent,
)
from app.tasks.analysis import run_analysis


class FakeStorage:
    def get_presigned_url(self, key: str, *, expires_in: int = 3600) -> str:
        return f"https://example.com/{key}?expires_in={expires_in}"


class FakeDate(date):
    @classmethod
    def today(cls) -> "FakeDate":
        return cls(2026, 4, 6)


def _patch_task_runtime(monkeypatch, db) -> None:
    bind = db.get_bind()
    task_session = sessionmaker(autocommit=False, autoflush=False, bind=bind)
    monkeypatch.setattr("app.tasks.analysis.SessionLocal", task_session)
    monkeypatch.setattr("app.tasks.analysis.get_storage_service", lambda: FakeStorage())
    monkeypatch.setattr("app.tasks.analysis.date", FakeDate)


def _make_analysis(db, *, status: str = "pending") -> AIAnalysis:
    user = User(username="task-user", hashed_password="x")
    db.add(user)
    db.flush()

    balcony = Balcony(name="Balcony", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()

    planter = Planter(balcony_id=balcony.id, name="Planter 1", order_index=0)
    db.add(planter)
    db.flush()

    care_profile = CareProfile(
        species="Test Species",
        watering="Keep moist",
        heat="Heat sensitive",
        light="Full sun",
    )
    db.add(care_profile)
    db.flush()

    plant = Plant(
        slug="test-plant",
        planter_id=planter.id,
        position_index=0,
        position_label="ימין",
        name_en="Test Plant",
        name_he="צמח בדיקה",
        species="Test Species",
        planted_at=FakeDate(2026, 4, 1),
        care_profile_id=care_profile.id,
        soil_moisture_pct=41,
        sun_hours=7.5,
    )
    db.add(plant)
    db.flush()

    log = DailyLog(
        user_id=user.id,
        date=FakeDate(2026, 4, 6),
        event_tags=["repotted", "treated_for_pests"],
        temperature_c=28,
        completion_status="complete",
    )
    log.plants.append(plant)
    db.add(log)
    db.flush()

    photo = PhotoEntry(
        daily_log_id=log.id,
        plant_id=plant.id,
        planter_id=planter.id,
        storage_key="photos/test-plant.jpg",
        image_url="https://example.com/photos/test-plant.jpg",
        thumbnail_url="https://example.com/photos/test-plant-thumb.jpg",
        thumbnail_key="photos/test-plant-thumb.jpg",
        mime_type="image/jpeg",
        capture_date=FakeDate(2026, 4, 6),
        view_type="wide",
    )
    watering = WateringEvent(
        user_id=user.id,
        date=FakeDate(2026, 4, 5),
        plant_id=plant.id,
        planter_id=planter.id,
        daily_log_id=log.id,
        watered=True,
    )
    history = PlantStatusHistory(
        plant_id=plant.id,
        status="חיוני",
        label="יציב",
        note="Looks stable",
        tone="secondary",
        date=FakeDate(2026, 4, 4),
        source="manual",
    )
    analysis = AIAnalysis(
        plant_id=plant.id,
        planter_id=planter.id,
        daily_log_id=log.id,
        status=status,
    )
    db.add_all([photo, watering, history, analysis])
    db.commit()
    db.refresh(analysis)
    return analysis


def test_run_analysis_writes_done_status(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)
    analysis = _make_analysis(db)

    good_result = AnalysisResult(
        provider="ollama",
        status="healthy",
        summary="Plant looks healthy",
        observations=["Green leaves"],
        issues=[],
        recommended_action="Continue as usual",
        uncertainty="None",
        confidence=0.9,
    )

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.return_value = good_result

        run_analysis(analysis.id)

    db.refresh(analysis)
    assert analysis.status == "done"
    assert analysis.ai_summary == "Plant looks healthy"
    assert analysis.observations == ["Green leaves"]
    assert analysis.confidence_score == 0.9


def test_run_analysis_writes_error_status_on_exception(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)
    analysis = _make_analysis(db)

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.side_effect = RuntimeError("Ollama is not running")

        run_analysis(analysis.id)

    db.refresh(analysis)
    assert analysis.status == "error"
    assert "Ollama is not running" in (analysis.raw_response or "")


def test_run_analysis_sets_running_before_calling_llm(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)
    analysis = _make_analysis(db)
    statuses_seen: list[str | None] = []

    def fake_analyze(_request):
        from app.tasks.analysis import SessionLocal

        with SessionLocal() as check_db:
            current = check_db.get(AIAnalysis, analysis.id)
            statuses_seen.append(current.status if current else None)
        return AnalysisResult(
            provider="ollama",
            status="healthy",
            summary="ok",
            observations=[],
            issues=[],
            confidence=0.8,
        )

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.side_effect = fake_analyze

        run_analysis(analysis.id)

    assert "running" in statuses_seen


def test_run_analysis_does_nothing_for_missing_id(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)

    run_analysis(99999)


def test_run_analysis_upserts_status_history(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)
    analysis = _make_analysis(db)

    good_result = AnalysisResult(
        provider="ollama",
        status="caution",
        summary="Some stress",
        observations=[],
        issues=["Dry soil"],
        recommended_action="Water now",
        confidence=0.75,
    )

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.return_value = good_result

        run_analysis(analysis.id)

    history = (
        db.query(PlantStatusHistory)
        .filter_by(plant_id=analysis.plant_id, source="llm")
        .first()
    )
    assert history is not None
    assert history.status == "מעקב"


def test_run_analysis_includes_plant_age_context(db, monkeypatch):
    _patch_task_runtime(monkeypatch, db)
    analysis = _make_analysis(db)
    captured_request = None

    def fake_analyze(request):
        nonlocal captured_request
        captured_request = request
        return AnalysisResult(
            provider="ollama",
            status="healthy",
            summary="ok",
            observations=[],
            issues=[],
            confidence=0.8,
        )

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.side_effect = fake_analyze

        run_analysis(analysis.id)

    assert captured_request is not None
    assert captured_request.extra_context["planted_at"] == "2026-04-01"
    assert captured_request.extra_context["plant_age"] == "5 days"
    assert captured_request.extra_context["log_event_tags"] == [
        "repotted",
        "treated for pests",
    ]
