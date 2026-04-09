from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.deps import get_db
from app.models import DailyLog, Plant, Planter, WateringEvent, User
from app.schemas.log import WateringEventCreate, WateringEventRead

router = APIRouter(prefix="/api/watering-events", tags=["watering"])


def _default_user_id(db: Session) -> int:
    user = db.execute(select(User).order_by(User.id.asc())).scalars().first()
    if user:
        return user.id

    user = User(username="local", hashed_password="local")
    db.add(user)
    db.flush()
    return user.id


def _load_watering_event(db: Session, event_id: int) -> tuple[WateringEvent, Plant | None, Planter | None] | None:
    row = db.execute(
        select(WateringEvent, Plant, Planter)
        .outerjoin(Plant, WateringEvent.plant_id == Plant.id)
        .outerjoin(Planter, WateringEvent.planter_id == Planter.id)
        .where(WateringEvent.id == event_id)
    ).first()
    return row if row else None


def _serialize_watering_event(row: tuple[WateringEvent, Plant | None, Planter | None]) -> WateringEventRead:
    event, plant, planter = row
    if plant is not None and plant.planter is not None and planter is None:
        planter = plant.planter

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
        planter_name=planter.name if planter else None,
    )


def _resolve_planter_id(db: Session, plant_id: int | None, planter_id: int | None) -> int | None:
    if plant_id is None and planter_id is None:
        return None

    if planter_id is not None:
        planter = db.execute(select(Planter).where(Planter.id == planter_id)).scalars().first()
        if not planter:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planter not found")

    if plant_id is None:
        return planter_id

    plant = db.execute(select(Plant).options(selectinload(Plant.planter)).where(Plant.id == plant_id)).scalars().first()
    if not plant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    resolved_planter_id = planter_id if planter_id is not None else plant.planter_id
    if planter_id is not None and resolved_planter_id != plant.planter_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Plant and planter do not match")

    return resolved_planter_id


@router.get("", response_model=list[WateringEventRead])
def read_watering_events(db: Session = Depends(get_db)) -> list[WateringEventRead]:
    rows = db.execute(
        select(WateringEvent, Plant, Planter)
        .outerjoin(Plant, WateringEvent.plant_id == Plant.id)
        .outerjoin(Planter, WateringEvent.planter_id == Planter.id)
        .order_by(WateringEvent.date.desc(), WateringEvent.id.desc())
    ).all()
    return [_serialize_watering_event(row) for row in rows]


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_watering_event(event_id: int, db: Session = Depends(get_db)) -> None:
    event = db.get(WateringEvent, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Watering event not found")
    db.delete(event)
    db.commit()


@router.post("", response_model=WateringEventRead, status_code=status.HTTP_201_CREATED)
def create_watering_event(payload: WateringEventCreate, db: Session = Depends(get_db)) -> WateringEventRead:
    resolved_planter_id = _resolve_planter_id(db, payload.plant_id, payload.planter_id)

    if payload.daily_log_id is not None:
        exists = db.execute(select(DailyLog.id).where(DailyLog.id == payload.daily_log_id)).first()
        if exists is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    event = WateringEvent(
        user_id=_default_user_id(db),
        date=payload.date,
        plant_id=payload.plant_id,
        planter_id=resolved_planter_id,
        daily_log_id=payload.daily_log_id,
        watered=payload.watered,
        until_runoff=payload.until_runoff,
        notes=payload.notes,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    row = _load_watering_event(db, event.id)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Watering event not found")
    return _serialize_watering_event(row)
