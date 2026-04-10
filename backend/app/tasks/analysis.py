from __future__ import annotations

from datetime import date
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.llm.base import AnalysisRequest, AnalysisResult
from app.models import AIAnalysis, DailyLog, FollowupAnswer, PhotoEntry, Plant, PlantStatusHistory, WateringEvent
from app.services.analysis_service import AnalysisService
from app.services.storage import get_storage_service
from app.tasks.celery_app import celery_app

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
            .order_by(PlantStatusHistory.date.desc(), PlantStatusHistory.id.desc())
            .limit(3)
        )
        .scalars()
        .all()
    )
    if not entries:
        return "No history yet."

    lines: list[str] = []
    for entry in reversed(entries):
        detail = entry.note or entry.label
        suffix = f" - {detail}" if detail else ""
        lines.append(f"{entry.date}: {entry.status}{suffix}")
    return "\n".join(lines)


def _latest_watering(db: Session, plant_id: int) -> str | None:
    event = (
        db.execute(
            select(WateringEvent)
            .where(WateringEvent.plant_id == plant_id)
            .order_by(WateringEvent.date.desc(), WateringEvent.id.desc())
        )
        .scalars()
        .first()
    )
    return str(event.date) if event else None


def _load_daily_log(db: Session, daily_log_id: int | None) -> DailyLog | None:
    if daily_log_id is None:
        return None
    return db.get(DailyLog, daily_log_id)


def _plant_age_days(planted_at: date | None, *, as_of: date) -> int | None:
    if planted_at is None:
        return None

    age_days = (as_of - planted_at).days
    if age_days < 0:
        return None
    return age_days


def _format_age(age_days: int | None) -> str | None:
    if age_days is None:
        return None
    if age_days == 1:
        return "1 day"
    return f"{age_days} days"


def _format_log_event_tags(event_tags: list[str] | None) -> list[str]:
    if not event_tags:
        return []
    return [str(tag).replace("_", " ") for tag in event_tags]


def _recent_followup_answers(db: Session, analysis_id: int) -> list[dict[str, str]]:
    answers = (
        db.execute(
            select(FollowupAnswer)
            .where(FollowupAnswer.analysis_id == analysis_id)
            .order_by(FollowupAnswer.answered_at.asc(), FollowupAnswer.id.asc())
        )
        .scalars()
        .all()
    )
    return [
        {
            "question": answer.question_text,
            "answer": answer.answer_text,
        }
        for answer in answers
    ]


def _build_request(db: Session, analysis: AIAnalysis) -> AnalysisRequest:
    plant: Optional[Plant] = db.get(Plant, analysis.plant_id)
    if plant is None:
        raise RuntimeError(f"Plant {analysis.plant_id} not found")

    photos = sorted(
        analysis.photos,
        key=lambda photo: (photo.uploaded_at, photo.id),
        reverse=True,
    )[:3]
    if not photos:
        photo_filters = [PhotoEntry.plant_id == analysis.plant_id]
        if analysis.daily_log_id is not None:
            photo_filters.append(PhotoEntry.daily_log_id == analysis.daily_log_id)

        photos = (
            db.execute(
                select(PhotoEntry)
                .where(*photo_filters)
                .order_by(PhotoEntry.uploaded_at.desc(), PhotoEntry.id.desc())
                .limit(3)
            )
            .scalars()
            .all()
        )

    storage = get_storage_service()
    image_urls: list[str] = []
    for photo in photos:
        if not photo.storage_key:
            continue
        try:
            image_urls.append(storage.get_presigned_url(photo.storage_key))
        except Exception:
            continue

    care = plant.care_profile
    log = _load_daily_log(db, analysis.daily_log_id)
    reference_date = log.date if log else date.today()
    age_days = _plant_age_days(plant.planted_at, as_of=reference_date)

    templates = care.followup_question_templates if care else {}
    if not templates:
        templates = {
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
                "האם הצמח חשוף לשינויי מזג אוויר חריגים?",
            ]
        }

    return AnalysisRequest(
        plant_slug=plant.slug,
        plant_name_he=plant.name_he,
        plant_name_en=plant.name_en,
        planter_name=plant.planter.name if plant.planter else None,
        image_urls=image_urls,
        notes=log.user_notes if log else None,
        temperature_c=log.temperature_c if log else None,
        soil_moisture_pct=plant.soil_moisture_pct,
        sun_hours=plant.sun_hours,
        extra_context={
            "care_watering": care.watering if care else None,
            "care_heat": care.heat if care else None,
            "care_light": care.light if care else None,
            "care_notes": care.notes if care else [],
            "followup_templates": templates,
            "ai_monitoring_rules": plant.ai_monitoring_rules,
            "species": plant.species,
            "recent_history": _format_history(db, plant.id),
            "last_watered": _latest_watering(db, plant.id),
            "log_event_tags": _format_log_event_tags(log.event_tags if log else None),
            "planted_at": str(plant.planted_at) if plant.planted_at else None,
            "plant_age": _format_age(age_days),
            "followup_answers": _recent_followup_answers(db, analysis.id),
        },
    )


def _tone_for_status(result_status: str) -> str:
    if result_status == "healthy":
        return "secondary"
    if result_status == "critical":
        return "tertiary"
    return "primary"


def _save_result(db: Session, analysis: AIAnalysis, result: AnalysisResult) -> None:
    analysis.ai_summary = result.summary
    analysis.observations = result.observations
    analysis.issues = result.issues
    analysis.recommended_action = result.recommended_action
    analysis.uncertainty = result.uncertainty
    analysis.confidence_score = result.confidence
    analysis.follow_up_questions = [
        {
            "question": question.question,
            "reason": question.reason,
            "options": question.options,
        }
        for question in result.follow_up_questions
    ]
    analysis.requires_followup = bool(result.follow_up_questions)
    analysis.raw_response = result.raw_response
    analysis.status = "done"

    today = date.today()
    status_entry = (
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
    if status_entry is None:
        status_entry = PlantStatusHistory(
            plant_id=analysis.plant_id,
            date=today,
            source="llm",
        )
        db.add(status_entry)

    status_entry.status = _STATUS_MAP.get(result.status, "מעקב")
    status_entry.label = result.summary[:128] if result.summary else None
    status_entry.note = result.recommended_action
    status_entry.tone = _tone_for_status(result.status)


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
            result = AnalysisService().analyze(request)
            _save_result(db, analysis, result)
            db.commit()
        except Exception as exc:
            db.rollback()
            failed_analysis = db.get(AIAnalysis, analysis_id)
            if failed_analysis is None:
                return
            failed_analysis.status = "error"
            failed_analysis.raw_response = str(exc)
            db.commit()
