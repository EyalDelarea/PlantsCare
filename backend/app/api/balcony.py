from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.analyses import AIAnalysisRead, _serialize_analysis
from app.deps import get_db
from app.models import AIAnalysis, Balcony, DailyLog, PhotoEntry, Plant, PlantStatusHistory, Planter, WateringEvent
from app.schemas import (
    BalconyRead,
    CareProfileRead,
    MetricsRead,
    PlantDetailRead,
    PlantGalleryEntryRead,
    PlantRead,
    PlantStatusHistoryRead,
    PlanterRead,
    PlanterRefRead,
    PlantUpdate,
    WateringHistoryRead,
)
from app.services.analysis_signals import has_request_better_photo_signal
from app.services.photo_urls import versioned_photo_url

router = APIRouter()

STATUS_SCORE = {"healthy": 0, "caution": 1, "stress": 2, "critical": 3}

STATUS_PRIORITY = {
    "ללא נתונים": -1,
    "חיוני": 0,
    "לא ודאי": 1,
    "מעקב": 2,
    "דישון": 3,
    "צמא": 4,
    "עומס חום": 5,
}


def _compute_trend(db: Session, plant_id: int, n: int = 5) -> str | None:
    analyses = (
        db.execute(
            select(AIAnalysis)
            .where(AIAnalysis.plant_id == plant_id, AIAnalysis.status.in_(STATUS_SCORE))
            .order_by(AIAnalysis.created_at.desc())
            .limit(n)
        )
        .scalars()
        .all()
    )
    if len(analyses) < 2:
        return None
    # oldest first
    ordered = list(reversed(analyses))
    first_half = ordered[: len(ordered) // 2]
    second_half = ordered[len(ordered) // 2 :]
    avg_first = sum(STATUS_SCORE.get(a.status, 1) for a in first_half) / len(first_half)
    avg_second = sum(STATUS_SCORE.get(a.status, 1) for a in second_half) / len(second_half)
    diff = avg_second - avg_first
    if diff < -0.3:
        return "משתפר"
    if diff > 0.3:
        return "מדרדר"
    return "יציב"


def _photo_display_url(photo: PhotoEntry | None) -> str | None:
    if photo is None:
        return None
    return versioned_photo_url(photo.thumbnail_url or photo.image_url, photo.uploaded_at)


def _gallery_entry(photo: PhotoEntry) -> PlantGalleryEntryRead | None:
    image_url = photo.image_url or photo.thumbnail_url
    if image_url is None:
        return None

    return PlantGalleryEntryRead(
        id=photo.id,
        image_url=versioned_photo_url(image_url, photo.uploaded_at) or image_url,
        thumbnail_url=versioned_photo_url(photo.thumbnail_url or photo.image_url, photo.uploaded_at),
        capture_date=photo.capture_date,
        view_type=photo.view_type,
        uploaded_at=photo.uploaded_at,
    )


def _normalize_list(values: object) -> list[str]:
    if isinstance(values, list):
        return [str(value) for value in values if value is not None]
    return []


def _normalize_follow_up_questions(values: object) -> list[str]:
    if not isinstance(values, list):
        return []

    items: list[str] = []
    for value in values:
        if isinstance(value, dict):
            question = value.get("question")
            if question:
                items.append(str(question))
        elif value is not None:
            items.append(str(value))
    return items


def _status_rank(status: str) -> int:
    return STATUS_PRIORITY.get(status, -1)


def _latest_status(db: Session, plant_id: int) -> PlantStatusHistory | None:
    return (
        db.execute(
            select(PlantStatusHistory)
            .where(PlantStatusHistory.plant_id == plant_id)
            .order_by(PlantStatusHistory.date.desc(), PlantStatusHistory.id.desc())
        )
        .scalars()
        .first()
    )


def _latest_watering_date(db: Session, plant_id: int) -> date | None:
    event = (
        db.execute(
            select(WateringEvent)
            .where(WateringEvent.plant_id == plant_id)
            .order_by(WateringEvent.date.desc(), WateringEvent.id.desc())
        )
        .scalars()
        .first()
    )
    return event.date if event else None


def _latest_check_date(db: Session, plant_id: int) -> date | None:
    photo = (
        db.execute(
            select(PhotoEntry)
            .where(PhotoEntry.plant_id == plant_id)
            .order_by(PhotoEntry.uploaded_at.desc())
        )
        .scalars()
        .first()
    )
    if photo is None:
        return None
    # Prefer explicit capture_date if set, otherwise use uploaded_at date
    return photo.capture_date or photo.uploaded_at.date()


def _latest_photo_entries(db: Session, plant_id: int, limit: int = 20, offset: int = 0) -> list[PhotoEntry]:
    return list(
        db.execute(
            select(PhotoEntry)
            .where(PhotoEntry.plant_id == plant_id)
            .order_by(PhotoEntry.capture_date.desc().nullslast(), PhotoEntry.id.desc())
            .offset(offset)
            .limit(limit)
        )
        .scalars()
        .all()
    )


def _latest_photo(db: Session, plant_id: int) -> PhotoEntry | None:
    photos = _latest_photo_entries(db, plant_id, limit=1)
    return photos[0] if photos else None


def _latest_analysis(db: Session, plant_id: int) -> AIAnalysis | None:
    return (
        db.execute(
            select(AIAnalysis)
            .where(AIAnalysis.plant_id == plant_id)
            .order_by(AIAnalysis.created_at.desc(), AIAnalysis.id.desc())
        )
        .scalars()
        .first()
    )


def _latest_daily_log(db: Session, plant_id: int) -> DailyLog | None:
    return (
        db.execute(
            select(DailyLog)
            .join(DailyLog.plants)
            .where(Plant.id == plant_id)
            .order_by(DailyLog.date.desc(), DailyLog.id.desc())
        )
        .scalars()
        .first()
    )


def _load_plant(db: Session, slug: str) -> Plant | None:
    return (
        db.execute(
            select(Plant)
            .options(selectinload(Plant.planter), selectinload(Plant.care_profile))
            .where(Plant.slug == slug)
        )
        .scalars()
        .first()
    )


def _build_plant_read(db: Session, plant: Plant) -> PlantRead:
    status = _latest_status(db, plant.id)
    photo = _latest_photo(db, plant.id)
    planter_name = plant.planter.name if plant.planter else None
    location = (
        f"{planter_name} · עמדה {plant.position_label}"
        if planter_name
        else f"ללא אדנית · עמדה {plant.position_label}"
    )
    analysis = _latest_analysis(db, plant.id)
    return PlantRead(
        id=plant.id,
        slug=plant.slug,
        planter_id=plant.planter_id,
        planter_name=planter_name,
        position_index=plant.position_index,
        position_label=plant.position_label,
        name_en=plant.name_en,
        name_he=plant.name_he,
        species=plant.species,
        planted_at=plant.planted_at,
        status=status.status if status else "ללא נתונים",
        image=_photo_display_url(photo),
        last_watered=_latest_watering_date(db, plant.id),
        last_checked_at=_latest_check_date(db, plant.id),
        ai_summary=analysis.ai_summary if analysis else None,
        location=location,
        toxicity_warning=plant.toxicity_warning,
        care_warning=plant.care_warning,
    )


def _build_planter_read(db: Session, planter: Planter) -> PlanterRead:
    plants = [_build_plant_read(db, plant) for plant in planter.plants]
    status = max(plants, key=lambda item: _status_rank(item.status)).status if plants else "ללא נתונים"
    summary = planter.notes or ", ".join(plant.name_he for plant in plants) or None
    return PlanterRead(
        id=planter.id,
        balcony_id=planter.balcony_id,
        name=planter.name,
        order_index=planter.order_index,
        location_description=planter.location_description,
        notes=planter.notes,
        ai_notes=_normalize_list(planter.ai_notes),
        status=status,
        summary=summary,
        plants=plants,
    )


def _build_plant_detail(db: Session, plant: Plant) -> PlantDetailRead:
    base = _build_plant_read(db, plant).model_dump()
    planter = plant.planter
    analysis = _latest_analysis(db, plant.id)
    latest_daily_log = _latest_daily_log(db, plant.id)
    status_entry = _latest_status(db, plant.id)
    photo_entries = _latest_photo_entries(db, plant.id, limit=20)
    timeline = [
        PlantStatusHistoryRead.model_validate(entry)
        for entry in db.execute(
            select(PlantStatusHistory)
            .where(PlantStatusHistory.plant_id == plant.id)
            .order_by(PlantStatusHistory.date.desc(), PlantStatusHistory.id.desc())
        )
        .scalars()
        .all()
    ]
    watering_history = [
        WateringHistoryRead.model_validate(event)
        for event in db.execute(
            select(WateringEvent)
            .where(WateringEvent.plant_id == plant.id)
            .order_by(WateringEvent.date.desc(), WateringEvent.id.desc())
        )
        .scalars()
        .all()
    ]
    gallery = [entry for photo in photo_entries if (entry := _gallery_entry(photo)) is not None]
    follow_up_questions = analysis.follow_up_questions if analysis else None

    base.update(
        {
            "analysis_id": analysis.id if analysis else None,
            "analysis_status": analysis.status if analysis else None,
            "trend": _compute_trend(db, plant.id),
            "planter": PlanterRefRead.model_validate(planter) if planter else None,
            "active": plant.active,
            "toxicity_warning": plant.toxicity_warning,
            "care_warning": plant.care_warning,
            "ai_monitoring_rules": plant.ai_monitoring_rules,
            "gallery": gallery,
            "observations": _normalize_list(analysis.observations if analysis else None),
            "issues": _normalize_list(analysis.issues if analysis else None),
            "recommended_action": analysis.recommended_action if analysis else None,
            "confidence": analysis.confidence_score if analysis else None,
            "uncertainty": analysis.uncertainty if analysis else None,
            "observed_changes": analysis.observed_changes if analysis else None,
            "follow_up_questions": _normalize_follow_up_questions(follow_up_questions),
            "request_better_photo": has_request_better_photo_signal(follow_up_questions),
            "care_profile": (
                CareProfileRead(
                    id=plant.care_profile.id,
                    species=plant.care_profile.species,
                    light=plant.care_profile.light,
                    watering=plant.care_profile.watering,
                    heat=plant.care_profile.heat,
                    toxicity=plant.care_profile.toxicity,
                    notes=_normalize_list(plant.care_profile.notes),
                    followup_question_templates=plant.care_profile.followup_question_templates,
                    source_version=plant.care_profile.source_version,
                )
                if plant.care_profile
                else None
            ),
            "metrics": MetricsRead(
                temperature_c=latest_daily_log.temperature_c if latest_daily_log else None,
                soil_moisture_pct=plant.soil_moisture_pct,
                sun_hours=plant.sun_hours,
            ),
            "timeline": timeline,
            "watering_history": watering_history,
            "status": status_entry.status if status_entry else "ללא נתונים",
            "last_watered": _latest_watering_date(db, plant.id),
            "image": _photo_display_url(photo_entries[0]) if photo_entries else None,
            "ai_summary": analysis.ai_summary if analysis else None,
        }
    )
    return PlantDetailRead(**base)


@router.get("/balcony", response_model=BalconyRead)
def read_balcony(db: Session = Depends(get_db)) -> BalconyRead:
    balcony = (
        db.execute(
            select(Balcony)
            .options(
                selectinload(Balcony.planters).selectinload(Planter.plants).selectinload(Plant.planter),
                selectinload(Balcony.planters).selectinload(Planter.plants).selectinload(Plant.care_profile),
            )
            .order_by(Balcony.id)
        )
        .scalars()
        .first()
    )
    if balcony is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Balcony not found")
    return BalconyRead(
        id=balcony.id,
        name=balcony.name,
        location=balcony.location,
        orientation=balcony.orientation,
        planters=[_build_planter_read(db, planter) for planter in balcony.planters],
    )


@router.get("/planters", response_model=list[PlanterRead])
def read_planters(db: Session = Depends(get_db)) -> list[PlanterRead]:
    planters = (
        db.execute(
            select(Planter)
            .options(
                selectinload(Planter.plants).selectinload(Plant.planter),
                selectinload(Planter.plants).selectinload(Plant.care_profile),
            )
            .order_by(Planter.order_index.asc(), Planter.id.asc())
        )
        .scalars()
        .all()
    )
    return [_build_planter_read(db, planter) for planter in planters]


@router.get("/plants", response_model=list[PlantRead])
def read_plants(db: Session = Depends(get_db)) -> list[PlantRead]:
    plants = (
        db.execute(
            select(Plant)
            .options(selectinload(Plant.planter), selectinload(Plant.care_profile))
            .outerjoin(Planter)
            .order_by(
                Plant.planter_id.is_(None),
                Planter.order_index.asc(),
                Plant.position_index.asc(),
                Plant.id.asc(),
            )
        )
        .scalars()
        .all()
    )
    return [_build_plant_read(db, plant) for plant in plants]


@router.get("/plants/{slug}", response_model=PlantDetailRead)
def read_plant(slug: str, db: Session = Depends(get_db)) -> PlantDetailRead:
    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    return _build_plant_detail(db, plant)


@router.get("/plants/{slug}/gallery", response_model=list[PlantGalleryEntryRead])
def read_plant_gallery(
    slug: str,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[PlantGalleryEntryRead]:
    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    entries = _latest_photo_entries(db, plant.id, limit=limit, offset=offset)
    return [entry for photo in entries if (entry := _gallery_entry(photo)) is not None]


@router.get("/plants/{slug}/analyses", response_model=list[AIAnalysisRead])
def read_plant_analyses(slug: str, db: Session = Depends(get_db)) -> list[AIAnalysisRead]:
    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    analyses = list(
        db.execute(
            select(AIAnalysis)
            .where(AIAnalysis.plant_id == plant.id)
            .order_by(AIAnalysis.created_at.desc(), AIAnalysis.id.desc())
        )
        .scalars()
        .all()
    )
    return [_serialize_analysis(a) for a in analyses]


@router.patch("/plants/{slug}", response_model=PlantDetailRead)
def update_plant(slug: str, payload: PlantUpdate, db: Session = Depends(get_db)) -> PlantDetailRead:
    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    update_data = payload.model_dump(exclude_unset=True)
    planted_at = update_data.get("planted_at")
    if planted_at and planted_at > date.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Plant start date cannot be in the future",
        )

    for field, value in update_data.items():
        setattr(plant, field, value)

    db.commit()
    refreshed = _load_plant(db, slug)
    if refreshed is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    return _build_plant_detail(db, refreshed)


@router.post("/plants/{slug}/analyse")
def analyse_plant(slug: str, db: Session = Depends(get_db)) -> list[dict]:
    from app.tasks.analysis import run_analysis as _run_analysis
    from app.models import AIAnalysis as _AIAnalysis

    plant = _load_plant(db, slug)
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    log_ids: list[int | None] = list(
        db.execute(
            select(PhotoEntry.daily_log_id)
            .where(PhotoEntry.plant_id == plant.id)
            .distinct()
            .order_by(PhotoEntry.daily_log_id.asc().nullsfirst())
        ).scalars().all()
    )

    if not log_ids:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="No photos found for this plant")

    results = []
    for i, log_id in enumerate(log_ids):
        existing = db.execute(
            select(_AIAnalysis)
            .where(_AIAnalysis.plant_id == plant.id, _AIAnalysis.daily_log_id == log_id)
            .order_by(_AIAnalysis.id.desc())
        ).scalars().first()

        if existing is None:
            analysis = _AIAnalysis(
                plant_id=plant.id,
                planter_id=plant.planter_id,
                daily_log_id=log_id,
                status="pending",
                raw_response=None,
            )
            db.add(analysis)
            db.flush()
        else:
            analysis = existing
            analysis.status = "pending"
            analysis.raw_response = None

        db.commit()
        db.refresh(analysis)
        _run_analysis.apply_async(args=[analysis.id], countdown=i * 10)
        results.append({"analysis_id": analysis.id, "plant_id": plant.id, "log_id": log_id})

    return results


@router.get("/plants/{slug}/status-history", response_model=list[PlantStatusHistoryRead])
def read_plant_status_history(slug: str, db: Session = Depends(get_db)) -> list[PlantStatusHistoryRead]:
    plant = db.execute(select(Plant).where(Plant.slug == slug)).scalars().first()
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")
    history = (
        db.execute(
            select(PlantStatusHistory)
            .where(PlantStatusHistory.plant_id == plant.id)
            .order_by(PlantStatusHistory.date.desc(), PlantStatusHistory.id.desc())
        )
        .scalars()
        .all()
    )
    return [PlantStatusHistoryRead.model_validate(entry) for entry in history]
