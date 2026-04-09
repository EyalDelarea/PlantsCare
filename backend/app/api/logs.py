from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.deps import get_db
from app.models import DailyLog, Plant, PhotoEntry, WateringEvent, User
from app.schemas.log import DailyLogCreate, DailyLogRead, DailyLogUpdate, LogPlantRead, WateringEventRead
from app.services.photo_urls import versioned_photo_url

router = APIRouter(prefix="/api/logs", tags=["logs"])


def _default_user_id(db: Session) -> int:
    user = db.execute(select(User).order_by(User.id.asc())).scalars().first()
    if user:
        return user.id

    user = User(username="local", hashed_password="local")
    db.add(user)
    db.flush()
    return user.id


def _load_log(db: Session, log_id: int) -> DailyLog | None:
    return db.execute(
        select(DailyLog)
        .where(DailyLog.id == log_id)
        .options(
            selectinload(DailyLog.plants).selectinload(Plant.planter),
            selectinload(DailyLog.watering_events),
            selectinload(DailyLog.photos),
        )
    ).scalars().first()


def _serialize_plant(plant: Plant) -> LogPlantRead:
    return LogPlantRead(
        id=plant.id,
        slug=plant.slug,
        name_he=plant.name_he,
        name_en=plant.name_en,
        planter_id=plant.planter_id,
        planter_name=plant.planter.name if plant.planter else None,
        position_index=plant.position_index,
        position_label=plant.position_label,
    )


def _serialize_watering_event(db: Session, event: WateringEvent) -> WateringEventRead:
    plant = None
    if event.plant_id is not None:
        plant = db.execute(
            select(Plant).options(selectinload(Plant.planter)).where(Plant.id == event.plant_id)
        ).scalars().first()

    return WateringEventRead(
        id=event.id,
        user_id=event.user_id,
        date=event.date,
        plant_id=event.plant_id,
        planter_id=event.planter_id,
        daily_log_id=event.daily_log_id,
        watered=event.watered,
        until_runoff=event.until_runoff,
        notes=event.notes,
        plant_slug=plant.slug if plant else None,
        plant_name_he=plant.name_he if plant else None,
        planter_name=plant.planter.name if plant and plant.planter else None,
    )


def _serialize_log(db: Session, log: DailyLog) -> DailyLogRead:
    sorted_plants = sorted(
        log.plants,
        key=lambda plant: (plant.position_index, plant.id),
    )
    sorted_watering_events = sorted(
        log.watering_events,
        key=lambda event: (event.date, event.id),
        reverse=True,
    )
    photo_urls = [
        versioned_photo_url(photo.thumbnail_url or photo.image_url, photo.uploaded_at)
        for photo in sorted(
            log.photos,
            key=lambda photo: (photo.capture_date or photo.uploaded_at.date(), photo.id),
            reverse=True,
        )
        if photo.thumbnail_url or photo.image_url
    ]

    return DailyLogRead(
        id=log.id,
        user_id=log.user_id,
        date=log.date,
        summary=log.summary,
        user_notes=log.user_notes,
        event_tags=[str(tag) for tag in log.event_tags or []],
        temperature_c=log.temperature_c,
        completion_status=log.completion_status,
        created_at=log.created_at,
        plants=[_serialize_plant(plant) for plant in sorted_plants],
        watering_events=[_serialize_watering_event(db, event) for event in sorted_watering_events],
        photo_urls=photo_urls,
        photo_count=len(photo_urls),
    )


def _resolve_plants(db: Session, plant_ids: list[int]) -> list[Plant]:
    if not plant_ids:
        return []

    plants = db.execute(select(Plant).options(selectinload(Plant.planter)).where(Plant.id.in_(plant_ids))).scalars().all()
    plants_by_id = {plant.id: plant for plant in plants}
    missing_ids = [plant_id for plant_id in plant_ids if plant_id not in plants_by_id]
    if missing_ids:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    return [plants_by_id[plant_id] for plant_id in plant_ids]


def _link_photos_to_log(
    db: Session,
    *,
    log: DailyLog,
    plant_ids: list[int],
    photo_ids: list[int],
) -> None:
    if not photo_ids:
        return

    photos = db.execute(select(PhotoEntry).where(PhotoEntry.id.in_(photo_ids))).scalars().all()
    photos_by_id = {photo.id: photo for photo in photos}
    missing_ids = [photo_id for photo_id in photo_ids if photo_id not in photos_by_id]
    if missing_ids:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")

    allowed_plant_ids = set(plant_ids)
    for photo_id in photo_ids:
        photo = photos_by_id[photo_id]
        if photo.daily_log_id is not None and photo.daily_log_id != log.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Photo is already linked to another log",
            )
        if photo.plant_id is not None and photo.plant_id not in allowed_plant_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Photo does not belong to selected plants",
            )

        photo.daily_log_id = log.id


@router.get("", response_model=list[DailyLogRead])
def read_logs(db: Session = Depends(get_db)) -> list[DailyLogRead]:
    logs = db.execute(
        select(DailyLog)
        .options(
            selectinload(DailyLog.plants).selectinload(Plant.planter),
            selectinload(DailyLog.watering_events),
            selectinload(DailyLog.photos),
        )
        .order_by(DailyLog.date.desc(), DailyLog.id.desc())
    ).scalars().all()
    return [_serialize_log(db, log) for log in logs]


@router.get("/{log_id}", response_model=DailyLogRead)
def read_log(log_id: int, db: Session = Depends(get_db)) -> DailyLogRead:
    log = _load_log(db, log_id)
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    return _serialize_log(db, log)


@router.post("", response_model=DailyLogRead, status_code=status.HTTP_201_CREATED)
def create_log(payload: DailyLogCreate, db: Session = Depends(get_db)) -> DailyLogRead:
    plants = _resolve_plants(db, payload.plant_ids)
    log = DailyLog(
        user_id=_default_user_id(db),
        date=payload.date,
        summary=payload.summary,
        user_notes=payload.user_notes,
        event_tags=payload.event_tags,
        temperature_c=payload.temperature_c,
        completion_status=payload.completion_status,
    )
    log.plants = plants
    db.add(log)
    db.flush()
    _link_photos_to_log(
        db,
        log=log,
        plant_ids=[plant.id for plant in plants],
        photo_ids=payload.photo_ids,
    )
    db.commit()
    db.refresh(log)
    loaded = _load_log(db, log.id)
    if not loaded:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    return _serialize_log(db, loaded)


@router.patch("/{log_id}", response_model=DailyLogRead)
def update_log(log_id: int, payload: DailyLogUpdate, db: Session = Depends(get_db)) -> DailyLogRead:
    log = db.execute(select(DailyLog).where(DailyLog.id == log_id)).scalars().first()
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    update_data = payload.model_dump(exclude_unset=True)
    plant_ids = update_data.pop("plant_ids", None)
    photo_ids = update_data.pop("photo_ids", None)
    for field, value in update_data.items():
        setattr(log, field, value)

    if plant_ids is not None:
        log.plants = _resolve_plants(db, plant_ids)

    if photo_ids is not None:
        linked_plant_ids = [plant.id for plant in log.plants]
        _link_photos_to_log(
            db,
            log=log,
            plant_ids=linked_plant_ids,
            photo_ids=photo_ids,
        )

    db.commit()
    db.refresh(log)
    loaded = _load_log(db, log.id)
    if not loaded:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")
    return _serialize_log(db, loaded)
