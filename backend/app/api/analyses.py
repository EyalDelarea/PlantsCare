from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import AIAnalysis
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
    created_at: datetime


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
        created_at=analysis.created_at,
    )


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
