from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models.settings import SystemSettings

router = APIRouter(prefix="/api/system-settings", tags=["settings"])


class SystemSettingsRead(BaseModel):
    heat_wave_active: bool


class SystemSettingsUpdate(BaseModel):
    heat_wave_active: bool


def _get_or_create_settings(db: Session) -> SystemSettings:
    obj = db.get(SystemSettings, 1)
    if obj is None:
        obj = SystemSettings(id=1, heat_wave_active=False)
        db.add(obj)
        db.commit()
        db.refresh(obj)
    return obj


@router.get("", response_model=SystemSettingsRead)
def get_settings(db: Session = Depends(get_db)) -> SystemSettingsRead:
    obj = _get_or_create_settings(db)
    return SystemSettingsRead(heat_wave_active=obj.heat_wave_active)


@router.patch("", response_model=SystemSettingsRead)
def update_settings(payload: SystemSettingsUpdate, db: Session = Depends(get_db)) -> SystemSettingsRead:
    obj = _get_or_create_settings(db)
    obj.heat_wave_active = payload.heat_wave_active
    db.commit()
    db.refresh(obj)
    return SystemSettingsRead(heat_wave_active=obj.heat_wave_active)
