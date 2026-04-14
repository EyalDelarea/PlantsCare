from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import AIAnalysis, FollowupAnswer, Plant
from app.services.analysis_errors import simplify_analysis_error
from app.services.analysis_signals import has_request_better_photo_signal

router = APIRouter(prefix="/api/analyses", tags=["analyses"])


class AIAnalysisRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    error_message: Optional[str] = None
    ai_summary: Optional[str] = None
    observations: list[Any] = Field(default_factory=list)
    issues: list[Any] = Field(default_factory=list)
    recommended_action: Optional[str] = None
    uncertainty: Optional[str] = None
    confidence: Optional[float] = None
    follow_up_questions: list[Any] = Field(default_factory=list)
    request_better_photo: bool = False
    observed_changes: Optional[str] = None
    created_at: datetime


class FollowupAnswerCreate(BaseModel):
    answer_text: str = Field(min_length=1, max_length=600)
    question_text: Optional[str] = None


def _serialize_analysis(analysis: AIAnalysis) -> AIAnalysisRead:
    follow_up_questions = analysis.follow_up_questions or []
    return AIAnalysisRead(
        id=analysis.id,
        status=analysis.status,
        error_message=(
            simplify_analysis_error(analysis.raw_response)
            if analysis.status == "error"
            else None
        ),
        ai_summary=analysis.ai_summary,
        observations=analysis.observations or [],
        issues=analysis.issues or [],
        recommended_action=analysis.recommended_action,
        uncertainty=analysis.uncertainty,
        confidence=analysis.confidence_score,
        follow_up_questions=follow_up_questions,
        request_better_photo=has_request_better_photo_signal(follow_up_questions),
        observed_changes=analysis.observed_changes,
        created_at=analysis.created_at,
    )


def _first_followup_question_text(analysis: AIAnalysis) -> str | None:
    values = analysis.follow_up_questions or []
    if not isinstance(values, list) or not values:
        return None

    first = values[0]
    if isinstance(first, dict):
        question = first.get("question")
        if question is None:
            return None
        text = str(question).strip()
        return text or None

    if first is None:
        return None

    text = str(first).strip()
    return text or None


@router.get("/{analysis_id}", response_model=AIAnalysisRead)
def get_analysis(analysis_id: int, db: Session = Depends(get_db)) -> AIAnalysisRead:
    analysis = db.get(AIAnalysis, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return _serialize_analysis(analysis)


@router.post("/{analysis_id}/retry", response_model=AIAnalysisRead)
def retry_analysis(analysis_id: int, db: Session = Depends(get_db)) -> AIAnalysisRead:
    analysis = db.get(AIAnalysis, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")

    from app.tasks.analysis import run_analysis

    analysis.status = "pending"
    analysis.raw_response = None
    db.commit()
    db.refresh(analysis)
    run_analysis.delay(analysis_id)
    return _serialize_analysis(analysis)


@router.post("/{analysis_id}/followup-answers", response_model=AIAnalysisRead)
def submit_followup_answer(
    analysis_id: int,
    payload: FollowupAnswerCreate,
    db: Session = Depends(get_db),
) -> AIAnalysisRead:
    analysis = db.get(AIAnalysis, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")

    answer_text = payload.answer_text.strip()
    if not answer_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Answer text is required",
        )

    question_text = (payload.question_text or "").strip() or _first_followup_question_text(analysis)
    if not question_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No follow-up question is available for this analysis",
        )

    answer = FollowupAnswer(
        analysis_id=analysis.id,
        question_text=question_text,
        answer_text=answer_text,
    )
    db.add(answer)

    from app.tasks.analysis import run_analysis

    analysis.status = "pending"
    analysis.raw_response = None
    db.commit()
    db.refresh(analysis)
    run_analysis.delay(analysis.id)
    return _serialize_analysis(analysis)


class QueueBatchItem(BaseModel):
    plant_id: int
    log_id: Optional[int] = None


class QueueBatchRequest(BaseModel):
    items: list[QueueBatchItem]
    stagger_seconds: int = Field(default=30, ge=0, le=300)


class QueueBatchResponseItem(BaseModel):
    analysis_id: int
    plant_id: int
    eta_seconds: int


@router.post("/queue-batch", response_model=list[QueueBatchResponseItem])
def queue_batch_analyses(
    payload: QueueBatchRequest,
    db: Session = Depends(get_db),
) -> list[QueueBatchResponseItem]:
    from app.tasks.analysis import run_analysis as _run_analysis

    # Deduplicate by (plant_id, log_id)
    seen: set[tuple[int, Optional[int]]] = set()
    unique_items: list[QueueBatchItem] = []
    for item in payload.items:
        key = (item.plant_id, item.log_id)
        if key not in seen:
            seen.add(key)
            unique_items.append(item)

    results: list[QueueBatchResponseItem] = []
    for i, item in enumerate(unique_items):
        plant = db.get(Plant, item.plant_id)
        if plant is None:
            continue

        # Find or create analysis record
        analysis = db.execute(
            select(AIAnalysis)
            .where(
                AIAnalysis.plant_id == item.plant_id,
                AIAnalysis.daily_log_id == item.log_id,
            )
            .order_by(AIAnalysis.id.desc())
        ).scalars().first()

        if analysis is None:
            analysis = AIAnalysis(
                plant_id=item.plant_id,
                planter_id=plant.planter_id,
                daily_log_id=item.log_id,
                status="pending",
                raw_response=None,
            )
            db.add(analysis)
            db.flush()
        else:
            analysis.status = "pending"
            analysis.raw_response = None

        db.commit()
        db.refresh(analysis)

        eta = i * payload.stagger_seconds
        _run_analysis.apply_async(args=[analysis.id], countdown=eta)

        results.append(QueueBatchResponseItem(
            analysis_id=analysis.id,
            plant_id=item.plant_id,
            eta_seconds=eta,
        ))

    return results
