# LLM App Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire real LLM analysis end-to-end — auto-trigger on photo upload, run chain-of-thought Gemma 4 analysis via Celery, persist results, and show a live "מנתח..." badge on the plant detail page that auto-refreshes when done.

**Architecture:** Photo upload enqueues a Celery task with the `AIAnalysis` ID. The task loads full plant context from the DB, calls `OllamaAdapter.analyze()` with an English chain-of-thought prompt, and writes the result back to the `AIAnalysis` record. The frontend polls a new `/api/analyses/{id}` endpoint every 5s and triggers a Next.js `router.refresh()` when status becomes `"done"`.

**Tech Stack:** Python/FastAPI/SQLAlchemy (backend), Celery + Redis (task queue), Next.js App Router + client component (frontend), existing `OllamaAdapter` (LLM).

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Modify | `backend/app/llm/prompt.py` | Replace Hebrew prompt with English chain-of-thought |
| Rewrite | `backend/app/tasks/analysis.py` | Load from DB → run analysis → save result |
| Modify | `backend/app/api/photos.py` | Trigger Celery task after upload, keep status="pending" |
| Modify | `backend/app/schemas/balcony.py` | Add `analysis_id` to `PlantDetailRead` |
| Modify | `backend/app/api/balcony.py` | Expose `analysis_id` in `_build_plant_detail` |
| Create | `backend/app/api/analyses.py` | `GET /api/analyses/{id}` + `POST /api/analyses/{id}/retry` |
| Modify | `backend/app/main.py` | Register analyses router |
| Create | `backend/tests/test_analysis_task.py` | Task unit tests |
| Create | `backend/tests/test_api_analyses.py` | API endpoint tests |
| Modify | `frontend/lib/types.ts` | Add `AIAnalysisRead`, `analysis_id` to `PlantDetailRead` |
| Modify | `frontend/lib/api.ts` | Add `getAnalysis`, `retryAnalysis` |
| Create | `frontend/components/plants/analysis-poller.tsx` | Client component — polls + triggers refresh |
| Modify | `frontend/app/(shell)/plants/[id]/page.tsx` | Mount poller, show "מנתח..." badge |

---

## Task 1: Update prompt to English chain-of-thought

**Files:**
- Modify: `backend/app/llm/prompt.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Update the prompt tests**

Replace the existing `test_build_system_prompt_*` tests in `backend/tests/llm/test_adapters.py`. Find and replace those four tests with:

```python
def test_build_system_prompt_includes_plant_name():
    request = AnalysisRequest(
        plant_slug="white-chrysanthemum",
        plant_name_he="חרצית לבנה",
        plant_name_en="White Chrysanthemum",
        planter_name="Planter 1",
    )
    prompt = build_system_prompt(request)
    assert "White Chrysanthemum" in prompt
    assert "חרצית לבנה" in prompt
    assert "Planter 1" in prompt


def test_build_system_prompt_includes_care_profile_from_extra_context():
    request = AnalysisRequest(
        plant_slug="test",
        extra_context={
            "care_watering": "Keep moist",
            "care_heat": "Heat sensitive",
            "care_light": "Full sun",
            "recent_history": "2026-04-01: healthy",
            "last_watered": "2026-04-03",
        },
    )
    prompt = build_system_prompt(request)
    assert "Keep moist" in prompt
    assert "Heat sensitive" in prompt
    assert "2026-04-01: healthy" in prompt


def test_build_system_prompt_uses_no_history_placeholder():
    request = AnalysisRequest(plant_slug="test", extra_context={})
    prompt = build_system_prompt(request)
    assert "No history yet" in prompt


def test_build_system_prompt_includes_notes_when_present():
    request = AnalysisRequest(plant_slug="test", notes="Yellow edges")
    prompt = build_system_prompt(request)
    assert "Yellow edges" in prompt


def test_build_system_prompt_requests_hebrew_output():
    request = AnalysisRequest(plant_slug="test")
    prompt = build_system_prompt(request)
    assert "Hebrew" in prompt
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "build_system_prompt" -v
```

Expected: multiple FAIL — prompt still in Hebrew.

- [ ] **Step 3: Replace `build_system_prompt` in `backend/app/llm/prompt.py`**

Replace only the `build_system_prompt` function (leave `parse_analysis_response` and helpers unchanged):

```python
def build_system_prompt(request: AnalysisRequest) -> str:
    def fmt(value: Any, suffix: str = "") -> str:
        return f"{value}{suffix}" if value is not None else "unknown"

    ctx = request.extra_context or {}
    name_he = request.plant_name_he or request.plant_slug
    name_en = request.plant_name_en or ""
    last_watered = ctx.get("last_watered", "unknown")
    care_watering = ctx.get("care_watering", "unknown")
    care_heat = ctx.get("care_heat", "unknown")
    care_light = ctx.get("care_light", "unknown")
    recent_history = ctx.get("recent_history") or "No history yet."
    notes_block = f"\n- User notes: {request.notes}" if request.notes else ""

    return f"""You are an expert plant care specialist for urban balcony gardens in Israel.

PLANT CONTEXT:
- Name: {name_he} ({name_en})
- Location: {request.planter_name or "unknown"}
- Last watered: {last_watered}
- Temperature: {fmt(request.temperature_c, "°C")} | Soil moisture: {fmt(request.soil_moisture_pct, "%")} | Sun hours: {fmt(request.sun_hours, "h")}
- Care profile: Watering={care_watering} | Heat={care_heat} | Light={care_light}{notes_block}

RECENT HISTORY:
{recent_history}

Reason through the following stages before answering:

STAGE 1 — Visual observation:
Describe exactly what you see in the photo(s). Focus on leaves, color, texture, growth pattern, and any unusual signs.

STAGE 2 — Compare against care profile:
Does the visual state match the plant's known requirements? Identify any mismatches.

STAGE 3 — Historical context:
Is there a trend — improvement, decline, or stable? Does the history explain what you see?

STAGE 4 — Conclusion:
Based on the above reasoning, return ONLY valid JSON (no other text).
Write all user-facing string fields (summary, observations, issues, recommended_action, uncertainty) in Hebrew.

Return this exact JSON shape:
{{"status":"healthy|caution|stress|critical","summary":"...","observations":["..."],"issues":["..."],"recommended_action":"...","uncertainty":"...","confidence":0.0,"follow_up_questions":[{{"question":"...","reason":"...","options":["..."]}}]}}"""
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "build_system_prompt" -v
```

Expected: all 5 prompt tests PASS.

- [ ] **Step 5: Run full adapter test suite**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -v
```

Expected: all tests PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/app/llm/prompt.py backend/tests/llm/test_adapters.py
git commit -m "feat: update LLM prompt to English chain-of-thought with Hebrew output"
```

---

## Task 2: Rewrite analysis Celery task

**Files:**
- Rewrite: `backend/app/tasks/analysis.py`
- Create: `backend/tests/test_analysis_task.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_analysis_task.py`:

```python
from __future__ import annotations

from datetime import date, datetime
from unittest.mock import MagicMock, patch

import pytest

from app.llm.base import AnalysisResult
from app.models import AIAnalysis, Plant, PhotoEntry, PlantStatusHistory, WateringEvent
from app.tasks.analysis import run_analysis


def _make_analysis(db, *, status="pending") -> AIAnalysis:
    plant = Plant(
        slug="test-plant",
        planter_id=1,
        position_index=0,
        position_label="ימין",
        name_en="Test Plant",
        name_he="צמח בדיקה",
        species="Test Species",
    )
    db.add(plant)
    db.flush()

    analysis = AIAnalysis(
        plant_id=plant.id,
        daily_log_id=None,
        status=status,
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    db.refresh(plant)
    return analysis


def test_run_analysis_writes_done_status(db):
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


def test_run_analysis_writes_error_status_on_exception(db):
    analysis = _make_analysis(db)

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.side_effect = RuntimeError("Ollama is not running")

        run_analysis(analysis.id)

    db.refresh(analysis)
    assert analysis.status == "error"
    assert "Ollama is not running" in (analysis.raw_response or "")


def test_run_analysis_sets_running_before_calling_llm(db):
    analysis = _make_analysis(db)
    statuses_seen = []

    def fake_analyze(request):
        # Read the status mid-task
        from app.database import SessionLocal
        with SessionLocal() as check_db:
            a = check_db.get(AIAnalysis, analysis.id)
            statuses_seen.append(a.status if a else None)
        return AnalysisResult(provider="ollama", status="healthy", summary="ok",
                              observations=[], issues=[], confidence=0.8)

    with patch("app.tasks.analysis.AnalysisService") as mock_service_cls:
        mock_service = MagicMock()
        mock_service_cls.return_value = mock_service
        mock_service.analyze.side_effect = fake_analyze
        run_analysis(analysis.id)

    assert "running" in statuses_seen


def test_run_analysis_does_nothing_for_missing_id(db):
    # Should not raise — just return silently
    run_analysis(99999)


def test_run_analysis_upserts_status_history(db):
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

    history = db.query(PlantStatusHistory).filter_by(
        plant_id=analysis.plant_id, source="llm"
    ).first()
    assert history is not None
    assert history.status == "מעקב"
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/test_analysis_task.py -v
```

Expected: FAIL — `run_analysis` currently takes `payload: dict`, not `analysis_id: int`.

- [ ] **Step 3: Rewrite `backend/app/tasks/analysis.py`**

```python
from __future__ import annotations

from dataclasses import asdict
from datetime import date, datetime
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.llm.base import AnalysisRequest, AnalysisResult
from app.models import (
    AIAnalysis,
    DailyLog,
    PhotoEntry,
    Plant,
    PlantStatusHistory,
    WateringEvent,
)
from app.services.analysis_service import AnalysisService
from app.services.storage import get_storage_service
from app.tasks.celery_app import celery_app

# Map LLM status strings to Hebrew PlantStatusHistory status values
_STATUS_MAP = {
    "healthy": "חיוני",
    "caution": "מעקב",
    "stress": "לא ודאי",
    "critical": "צמא",
}


def _format_history(db: Session, plant_id: int) -> str:
    entries = (
        db.execute(
            select(PlantStatusHistory)
            .where(PlantStatusHistory.plant_id == plant_id)
            .order_by(PlantStatusHistory.date.desc())
            .limit(3)
        )
        .scalars()
        .all()
    )
    if not entries:
        return "No history yet."
    return "\n".join(
        f"{entry.date}: {entry.status} — {entry.note or entry.label or ''}"
        for entry in reversed(entries)
    )


def _latest_watering(db: Session, plant_id: int) -> Optional[str]:
    event = (
        db.execute(
            select(WateringEvent)
            .where(WateringEvent.plant_id == plant_id)
            .order_by(WateringEvent.date.desc())
        )
        .scalars()
        .first()
    )
    return str(event.date) if event else None


def _latest_temperature(db: Session, daily_log_id: Optional[int]) -> Optional[int]:
    if not daily_log_id:
        return None
    log = db.get(DailyLog, daily_log_id)
    return log.temperature_c if log else None


def _build_request(db: Session, analysis: AIAnalysis) -> AnalysisRequest:
    plant: Optional[Plant] = db.get(Plant, analysis.plant_id)
    if plant is None:
        raise RuntimeError(f"Plant {analysis.plant_id} not found")

    photos = (
        db.execute(
            select(PhotoEntry)
            .where(
                PhotoEntry.plant_id == analysis.plant_id,
                PhotoEntry.daily_log_id == analysis.daily_log_id,
            )
            .order_by(PhotoEntry.uploaded_at.desc())
            .limit(3)
        )
        .scalars()
        .all()
    )

    storage = get_storage_service()
    image_urls = []
    for photo in photos:
        if photo.storage_key:
            try:
                image_urls.append(storage.get_presigned_url(photo.storage_key))
            except Exception:
                pass

    care = plant.care_profile
    recent_history = _format_history(db, plant.id)
    last_watered = _latest_watering(db, plant.id)
    temperature_c = _latest_temperature(db, analysis.daily_log_id)

    return AnalysisRequest(
        plant_slug=plant.slug,
        plant_name_he=plant.name_he,
        plant_name_en=plant.name_en,
        planter_name=plant.planter.name if plant.planter else None,
        image_urls=image_urls,
        temperature_c=temperature_c,
        soil_moisture_pct=plant.soil_moisture_pct,
        sun_hours=plant.sun_hours,
        extra_context={
            "care_watering": care.watering if care else None,
            "care_heat": care.heat if care else None,
            "care_light": care.light if care else None,
            "recent_history": recent_history,
            "last_watered": last_watered,
        },
    )


def _save_result(db: Session, analysis: AIAnalysis, result: AnalysisResult) -> None:
    analysis.ai_summary = result.summary
    analysis.observations = result.observations
    analysis.issues = result.issues
    analysis.recommended_action = result.recommended_action
    analysis.uncertainty = result.uncertainty
    analysis.confidence_score = result.confidence
    analysis.follow_up_questions = [
        {"question": q.question, "reason": q.reason, "options": q.options}
        for q in result.follow_up_questions
    ]
    analysis.raw_response = result.raw_response
    analysis.status = "done"

    hebrew_status = _STATUS_MAP.get(result.status, "מעקב")
    today = date.today()
    existing = (
        db.execute(
            select(PlantStatusHistory)
            .where(
                PlantStatusHistory.plant_id == analysis.plant_id,
                PlantStatusHistory.date == today,
                PlantStatusHistory.source == "llm",
            )
        )
        .scalars()
        .first()
    )
    if existing is None:
        existing = PlantStatusHistory(
            plant_id=analysis.plant_id,
            date=today,
            source="llm",
        )
        db.add(existing)

    existing.status = hebrew_status
    existing.label = result.summary[:64] if result.summary else None
    existing.note = result.recommended_action
    existing.tone = "primary" if result.status == "healthy" else "secondary"


@celery_app.task(name="app.tasks.analysis.run_analysis")
def run_analysis(analysis_id: int) -> None:
    with SessionLocal() as db:
        analysis: Optional[AIAnalysis] = db.get(AIAnalysis, analysis_id)
        if analysis is None:
            return

        analysis.status = "running"
        db.commit()

        try:
            request = _build_request(db, analysis)
            service = AnalysisService()
            result = service.analyze(request)
            _save_result(db, analysis, result)
        except Exception as exc:
            analysis.status = "error"
            analysis.raw_response = str(exc)

        db.commit()
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/test_analysis_task.py -v
```

Expected: all 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/tasks/analysis.py backend/tests/test_analysis_task.py
git commit -m "feat: rewrite analysis task to load context from DB and persist LLM result"
```

---

## Task 3: Trigger task from photo upload

**Files:**
- Modify: `backend/app/api/photos.py`

- [ ] **Step 1: Update `_upsert_initial_review` to keep `status="pending"`**

In `backend/app/api/photos.py`, find `_upsert_initial_review`. Change this line:

```python
analysis.status = "done"
```

To:

```python
analysis.status = "pending"
```

- [ ] **Step 2: Add task dispatch after `db.commit()` in `upload_photos`**

At the end of `upload_photos`, after `db.commit()` and before `return`, add:

```python
    # Dispatch real analysis task
    from app.tasks.analysis import run_analysis as _run_analysis

    pending_analysis = db.execute(
        select(AIAnalysis)
        .where(AIAnalysis.daily_log_id == log.id, AIAnalysis.plant_id == plant.id)
        .order_by(AIAnalysis.id.desc())
    ).scalars().first()
    if pending_analysis is not None:
        _run_analysis.delay(pending_analysis.id)
```

- [ ] **Step 3: Verify existing photo upload tests still pass**

```bash
cd backend && python -m pytest tests/test_photos.py -v
```

Expected: all PASS. (Tests mock at a higher level and won't trigger Celery.)

- [ ] **Step 4: Commit**

```bash
git add backend/app/api/photos.py
git commit -m "feat: trigger LLM analysis task on photo upload"
```

---

## Task 4: Expose `analysis_id` in plant detail API

**Files:**
- Modify: `backend/app/schemas/balcony.py`
- Modify: `backend/app/api/balcony.py`

- [ ] **Step 1: Add `analysis_id` to `PlantDetailRead` schema**

In `backend/app/schemas/balcony.py`, update `PlantDetailRead`:

```python
class PlantDetailRead(PlantRead):
    analysis_id: Optional[int] = None          # ← add this line
    planter: Optional[PlanterRefRead] = None
    active: bool
    toxicity_warning: Optional[str] = None
    ai_monitoring_rules: Optional[dict[str, Any]] = None
    gallery: list[str] = Field(default_factory=list)
    observations: list[str] = Field(default_factory=list)
    issues: list[str] = Field(default_factory=list)
    recommended_action: Optional[str] = None
    confidence: Optional[float] = None
    uncertainty: Optional[str] = None
    follow_up_questions: list[str] = Field(default_factory=list)
    care_profile: Optional[CareProfileRead] = None
    metrics: Optional[MetricsRead] = None
    timeline: list[PlantStatusHistoryRead] = Field(default_factory=list)
    analysis_status: Optional[str] = None      # ← add this line
```

- [ ] **Step 2: Expose `analysis_id` and `analysis_status` in `_build_plant_detail`**

In `backend/app/api/balcony.py`, inside `_build_plant_detail`, find the `base.update({...})` call and add two entries:

```python
        base.update(
            {
                "analysis_id": analysis.id if analysis else None,           # ← add
                "analysis_status": analysis.status if analysis else None,   # ← add
                "planter": PlanterRefRead.model_validate(planter) if planter else None,
                # ... rest unchanged
            }
        )
```

- [ ] **Step 3: Verify the existing read API tests still pass**

```bash
cd backend && python -m pytest tests/test_api_read.py -v
```

Expected: all PASS.

- [ ] **Step 4: Commit**

```bash
git add backend/app/schemas/balcony.py backend/app/api/balcony.py
git commit -m "feat: expose analysis_id and analysis_status in plant detail API"
```

---

## Task 5: New analyses API endpoints

**Files:**
- Create: `backend/app/api/analyses.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_api_analyses.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_api_analyses.py`:

```python
from __future__ import annotations

from unittest.mock import patch

import pytest

from app.models import AIAnalysis, Plant, Planter, Balcony, User


def _seed(db) -> AIAnalysis:
    user = User(username="test", hashed_password="x")
    db.add(user)
    db.flush()

    balcony = Balcony(name="B", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()

    planter = Planter(balcony_id=balcony.id, name="P1", order_index=0)
    db.add(planter)
    db.flush()

    plant = Plant(
        slug="test-plant", planter_id=planter.id, position_index=0,
        position_label="ימין", name_en="Test", name_he="בדיקה", species="Test"
    )
    db.add(plant)
    db.flush()

    analysis = AIAnalysis(
        plant_id=plant.id,
        status="done",
        ai_summary="Plant is healthy",
        observations=["Green"],
        issues=[],
        confidence_score=0.9,
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    return analysis


def test_get_analysis_returns_data(client, db):
    analysis = _seed(db)
    resp = client.get(f"/api/analyses/{analysis.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert data["id"] == analysis.id
    assert data["status"] == "done"
    assert data["ai_summary"] == "Plant is healthy"
    assert data["confidence"] == 0.9


def test_get_analysis_404(client, db):
    resp = client.get("/api/analyses/99999")
    assert resp.status_code == 404


def test_retry_analysis_resets_to_pending(client, db):
    analysis = _seed(db)
    analysis.status = "error"
    db.commit()

    with patch("app.api.analyses.run_analysis") as mock_task:
        mock_task.delay = lambda aid: None
        resp = client.post(f"/api/analyses/{analysis.id}/retry")

    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "pending"

    db.refresh(analysis)
    assert analysis.status == "pending"


def test_retry_analysis_404(client, db):
    resp = client.post("/api/analyses/99999/retry")
    assert resp.status_code == 404
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/test_api_analyses.py -v
```

Expected: FAIL — `/api/analyses` routes don't exist yet.

- [ ] **Step 3: Create `backend/app/api/analyses.py`**

```python
from __future__ import annotations

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import AIAnalysis

router = APIRouter(prefix="/api/analyses", tags=["analyses"])


class AIAnalysisRead(BaseModel):
    id: int
    status: str
    ai_summary: Optional[str] = None
    observations: list = []
    issues: list = []
    recommended_action: Optional[str] = None
    uncertainty: Optional[str] = None
    confidence: Optional[float] = Field(None, alias="confidence_score")
    follow_up_questions: list = []
    created_at: datetime

    model_config = {"from_attributes": True, "populate_by_name": True}


@router.get("/{analysis_id}", response_model=AIAnalysisRead)
def get_analysis(analysis_id: int, db: Session = Depends(get_db)) -> AIAnalysis:
    analysis = db.get(AIAnalysis, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return analysis


@router.post("/{analysis_id}/retry", response_model=AIAnalysisRead)
def retry_analysis(analysis_id: int, db: Session = Depends(get_db)) -> AIAnalysis:
    analysis = db.get(AIAnalysis, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")

    from app.tasks.analysis import run_analysis
    analysis.status = "pending"
    analysis.raw_response = None
    db.commit()
    db.refresh(analysis)
    run_analysis.delay(analysis_id)
    return analysis
```

- [ ] **Step 4: Register router in `backend/app/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import router as api_router
from app.api.analyses import router as analyses_router
from app.api.logs import router as logs_router
from app.api.photos import router as photos_router
from app.api.watering import router as watering_router

app = FastAPI(title="Balcony Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(analyses_router)
app.include_router(logs_router)
app.include_router(photos_router)
app.include_router(watering_router)

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/test_api_analyses.py -v
```

Expected: all 4 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/app/api/analyses.py backend/app/main.py backend/tests/test_api_analyses.py
git commit -m "feat: add GET /api/analyses/{id} and POST /api/analyses/{id}/retry endpoints"
```

---

## Task 6: Frontend types and API client

**Files:**
- Modify: `frontend/lib/types.ts`
- Modify: `frontend/lib/api.ts`

- [ ] **Step 1: Add `AIAnalysisRead` type and `analysis_id` to `PlantDetailRead` in `frontend/lib/types.ts`**

Add this new interface anywhere after the existing imports:

```typescript
export interface AIAnalysisRead {
  id: number;
  status: "pending" | "running" | "done" | "error";
  ai_summary: string | null;
  observations: string[];
  issues: string[];
  recommended_action: string | null;
  uncertainty: string | null;
  confidence: number | null;
  follow_up_questions: unknown[];
  created_at: string;
}
```

Add two fields to `PlantDetailRead`:

```typescript
export interface PlantDetailRead extends PlantRead {
  analysis_id: number | null;       // ← add
  analysis_status: string | null;   // ← add
  planter: PlanterRefRead | null;
  // ... rest unchanged
}
```

- [ ] **Step 2: Add `getAnalysis` and `retryAnalysis` to `frontend/lib/api.ts`**

In the `balconyApi` object, add two new methods after `getPlantStatusHistory`:

```typescript
  getAnalysis: (analysisId: number) =>
    apiFetch<AIAnalysisRead>(`/analyses/${analysisId}`),
  retryAnalysis: (analysisId: number) =>
    apiRequest<AIAnalysisRead>(`/analyses/${analysisId}/retry`, { method: "POST" }),
```

Also add the import at the top of the file:

```typescript
import type {
  AIAnalysisRead,
  // ... existing imports
} from "@/lib/types";
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/lib/types.ts frontend/lib/api.ts
git commit -m "feat: add AIAnalysisRead type and analysis API methods to frontend client"
```

---

## Task 7: AnalysisPoller client component

**Files:**
- Create: `frontend/components/plants/analysis-poller.tsx`

- [ ] **Step 1: Create `frontend/components/plants/analysis-poller.tsx`**

```typescript
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { balconyApi } from "@/lib/api";

interface AnalysisPollerProps {
  analysisId: number;
  onStatusChange: (status: string) => void;
}

const POLL_INTERVAL_MS = 5000;
const ACTIVE_STATUSES = new Set(["pending", "running"]);

export function AnalysisPoller({ analysisId, onStatusChange }: AnalysisPollerProps) {
  const router = useRouter();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    function stop() {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    async function poll() {
      try {
        const analysis = await balconyApi.getAnalysis(analysisId);
        onStatusChange(analysis.status);

        if (analysis.status === "done") {
          stop();
          router.refresh();
        } else if (!ACTIVE_STATUSES.has(analysis.status)) {
          // "error" or unexpected — stop polling, leave status to parent
          stop();
        }
      } catch {
        // Network error — keep polling
      }
    }

    intervalRef.current = setInterval(poll, POLL_INTERVAL_MS);
    // Poll immediately on mount
    poll();

    return stop;
  }, [analysisId, onStatusChange, router]);

  return null;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/components/plants/analysis-poller.tsx
git commit -m "feat: add AnalysisPoller client component for live analysis status"
```

---

## Task 8: Update plant detail page with poller and badge

**Files:**
- Modify: `frontend/app/(shell)/plants/[id]/page.tsx`

- [ ] **Step 1: Add a client wrapper component for the AI card header**

At the top of `frontend/app/(shell)/plants/[id]/page.tsx`, add this client component before the main `PlantDetailPage` export. It receives the initial analysis state and renders the poller + badge:

```typescript
"use client";

import { useState, useCallback } from "react";
import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { balconyApi } from "@/lib/api";

interface AICardHeaderProps {
  analysisId: number | null;
  initialStatus: string | null;
}

export function AICardHeader({ analysisId, initialStatus }: AICardHeaderProps) {
  const [status, setStatus] = useState(initialStatus ?? "done");
  const handleStatusChange = useCallback((s: string) => setStatus(s), []);

  const isActive = status === "pending" || status === "running";
  const isError = status === "error";

  return (
    <>
      {analysisId && isActive && (
        <AnalysisPoller analysisId={analysisId} onStatusChange={handleStatusChange} />
      )}
      {isActive && (
        <span className="animate-pulse rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          מנתח...
        </span>
      )}
      {isError && (
        <button
          className="text-xs font-semibold text-caution underline"
          onClick={() => {
            if (analysisId) {
              balconyApi.retryAnalysis(analysisId).then(() => setStatus("pending"));
            }
          }}
        >
          שגיאה — נסה שוב
        </button>
      )}
    </>
  );
}
```

Note: because this file mixes server and client components, add `"use client"` only to the `AICardHeader` function, not the file. In Next.js App Router, you can import a client component into a server component file — the `"use client"` directive on the function itself is not valid syntax. Instead, move `AICardHeader` to a separate file.

Correct approach — move the header to its own file: `frontend/components/plants/ai-card-header.tsx`:

```typescript
"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AnalysisPoller } from "@/components/plants/analysis-poller";
import { balconyApi } from "@/lib/api";

interface AICardHeaderProps {
  analysisId: number | null;
  initialStatus: string | null;
}

export function AICardHeader({ analysisId, initialStatus }: AICardHeaderProps) {
  const [status, setStatus] = useState(initialStatus ?? "done");
  const handleStatusChange = useCallback((s: string) => setStatus(s), []);

  const isActive = status === "pending" || status === "running";
  const isError = status === "error";

  return (
    <>
      {analysisId && isActive && (
        <AnalysisPoller analysisId={analysisId} onStatusChange={handleStatusChange} />
      )}
      {isActive && (
        <span className="animate-pulse rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          מנתח...
        </span>
      )}
      {isError && (
        <button
          className="text-xs font-semibold text-caution underline"
          onClick={() => {
            if (analysisId) {
              balconyApi.retryAnalysis(analysisId).then(() => setStatus("pending"));
            }
          }}
        >
          שגיאה — נסה שוב
        </button>
      )}
    </>
  );
}
```

Create this file at `frontend/components/plants/ai-card-header.tsx`.

- [ ] **Step 2: Update `frontend/app/(shell)/plants/[id]/page.tsx` to import and use `AICardHeader`**

Add the import at the top of `page.tsx`:

```typescript
import { AICardHeader } from "@/components/plants/ai-card-header";
```

Find the AI insights section header in `page.tsx` (around line 140):

```tsx
<div className="flex items-center gap-3">
  <Icon className="text-tertiary" filled name="auto_awesome" />
  <h2 className="font-headline text-2xl font-extrabold text-caution">
    תובנות AI
  </h2>
</div>
```

Replace it with:

```tsx
<div className="flex items-center gap-3">
  <Icon className="text-tertiary" filled name="auto_awesome" />
  <h2 className="font-headline text-2xl font-extrabold text-caution">
    תובנות AI
  </h2>
  <AICardHeader
    analysisId={plant.analysis_id ?? null}
    initialStatus={plant.analysis_status ?? null}
  />
</div>
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add frontend/components/plants/ai-card-header.tsx frontend/app/\(shell\)/plants/\[id\]/page.tsx
git commit -m "feat: add live analysis badge and poller to plant detail page"
```

---

## Task 9: End-to-end smoke test

Manual verification that the full flow works.

- [ ] **Step 1: Start all services**

In separate terminals:
```bash
# Terminal 1 — backend
cd backend && uvicorn app.main:app --reload

# Terminal 2 — Celery worker
cd backend && celery -A app.tasks.celery_app worker --loglevel=info

# Terminal 3 — Ollama
ollama serve

# Terminal 4 — frontend
cd frontend && npm run dev
```

- [ ] **Step 2: Upload a photo via the app**

Open `http://localhost:3000`, navigate to any plant, tap "בצע בדיקה", take or upload a photo, submit.

- [ ] **Step 3: Verify task is queued**

In the Celery worker terminal, you should see:
```
[INFO] Received task: app.tasks.analysis.run_analysis[...]
[INFO] Task app.tasks.analysis.run_analysis[...] succeeded
```

- [ ] **Step 4: Verify badge appears and disappears**

- Navigate to the plant detail page immediately after upload
- The AI card should show the pulsing "מנתח..." badge
- After the task completes (30-90s depending on Gemma4 speed), the page should refresh automatically and show real Hebrew observations/summary

- [ ] **Step 5: Verify error handling**

Stop Ollama (`Ctrl+C` in terminal 3), upload another photo. The badge should eventually change to "שגיאה — נסה שוב". Restart Ollama and click retry — analysis should re-run successfully.

---

## Context Prompt for Delegating Agent

Use this as the system/context prompt when delegating this plan to another agent:

---

**You are implementing LLM analysis integration for a balcony plant monitoring app.**

**Stack:**
- Backend: FastAPI + SQLAlchemy + Celery/Redis, in `backend/`
- Frontend: Next.js 14 App Router (TypeScript), in `frontend/`
- LLM: `OllamaAdapter` in `backend/app/llm/ollama.py` — calls local Ollama at `http://localhost:11434`, model `gemma4:26b`

**Key backend files:**
- `backend/app/models/analysis.py` — `AIAnalysis` model with fields: `id`, `plant_id`, `daily_log_id`, `status` ("pending"/"running"/"done"/"error"), `ai_summary`, `observations` (JSON list), `issues` (JSON list), `recommended_action`, `uncertainty`, `confidence_score`, `follow_up_questions` (JSON), `raw_response`
- `backend/app/models/balcony.py` — `Plant` model with `care_profile` relationship (has `.watering`, `.heat`, `.light`)
- `backend/app/models/status.py` — `PlantStatusHistory` model
- `backend/app/models/log.py` — `DailyLog`, `WateringEvent`
- `backend/app/models/photo.py` — `PhotoEntry` with `storage_key`, `plant_id`, `daily_log_id`
- `backend/app/tasks/analysis.py` — Celery task (currently stub — your job to rewrite)
- `backend/app/api/photos.py` — photo upload endpoint; calls `_upsert_initial_review` which writes fake data with `status="done"` — change to `"pending"` and add task dispatch
- `backend/app/api/balcony.py` — `_build_plant_detail` builds `PlantDetailRead` — add `analysis_id` and `analysis_status`
- `backend/app/schemas/balcony.py` — Pydantic schemas; `PlantDetailRead` needs `analysis_id: Optional[int]` and `analysis_status: Optional[str]`
- `backend/app/llm/prompt.py` — `build_system_prompt()` currently Hebrew-only — replace with English chain-of-thought (Hebrew output fields only)
- `backend/app/database.py` — `SessionLocal` for DB sessions in Celery tasks
- `backend/app/services/storage.py` — `get_storage_service()` returns `StorageService` with `.get_presigned_url(key)`

**Key frontend files:**
- `frontend/lib/types.ts` — add `AIAnalysisRead` interface and `analysis_id: number | null`, `analysis_status: string | null` to `PlantDetailRead`
- `frontend/lib/api.ts` — add `getAnalysis(id)` and `retryAnalysis(id)` to `balconyApi`
- `frontend/app/(shell)/plants/[id]/page.tsx` — server component, renders plant detail; needs to import `AICardHeader` client component and pass `analysis_id` + `analysis_status`

**What you're building:**
1. Update `prompt.py` — English chain-of-thought prompt, Hebrew JSON output fields
2. Rewrite `tasks/analysis.py` — takes `analysis_id: int`, loads Plant + Photos + history from DB, calls `AnalysisService`, writes result back, upserts `PlantStatusHistory`
3. Update `api/photos.py` — keep `status="pending"` in `_upsert_initial_review`, dispatch `run_analysis.delay(analysis_id)` after commit
4. Update schema + balcony API — expose `analysis_id` and `analysis_status` in `PlantDetailRead`
5. Create `api/analyses.py` — `GET /api/analyses/{id}` + `POST /api/analyses/{id}/retry`, register in `main.py`
6. Frontend types + API client additions
7. Create `frontend/components/plants/ai-card-header.tsx` — client component with `AnalysisPoller` + "מנתח..." badge + retry button
8. Create `frontend/components/plants/analysis-poller.tsx` — polls every 5s, calls `router.refresh()` on "done"
9. Update plant detail page to mount `AICardHeader`

**Rules:**
- TDD: write failing test first, implement, verify green
- Run `cd backend && python -m pytest tests/ -v` after each backend task
- Run `cd frontend && npx tsc --noEmit` after each frontend task
- Do NOT change `AnalysisService`, `OllamaAdapter`, or the existing adapter protocol
- `SessionLocal()` used as a context manager in Celery task (not `get_db()` — that's FastAPI-only)
- LLM status values from `AnalysisResult.status`: "healthy"→"חיוני", "caution"→"מעקב", "stress"→"לא ודאי", "critical"→"צמא"

**Implementation plan:** `docs/superpowers/plans/2026-04-06-llm-app-integration.md`
**Design spec:** `docs/superpowers/specs/2026-04-06-llm-app-integration-design.md`
