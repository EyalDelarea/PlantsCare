from datetime import date as date_type, datetime
from typing import Optional

from pydantic import Field

from app.schemas.balcony import APIModel


class LogPlantRead(APIModel):
    id: int
    slug: str
    name_he: str
    name_en: str
    planter_id: int
    planter_name: Optional[str] = None
    position_index: int
    position_label: str


class WateringEventRead(APIModel):
    id: int
    user_id: int
    date: date_type
    plant_id: Optional[int] = None
    planter_id: Optional[int] = None
    daily_log_id: Optional[int] = None
    watered: bool
    until_runoff: bool
    notes: Optional[str] = None
    plant_slug: Optional[str] = None
    plant_name_he: Optional[str] = None
    planter_name: Optional[str] = None


class DailyLogBase(APIModel):
    date: date_type
    summary: Optional[str] = None
    user_notes: Optional[str] = None
    temperature_c: Optional[int] = None
    completion_status: str = "draft"


class DailyLogCreate(DailyLogBase):
    plant_ids: list[int] = Field(default_factory=list)


class DailyLogUpdate(APIModel):
    date: Optional[date_type] = None
    summary: Optional[str] = None
    user_notes: Optional[str] = None
    temperature_c: Optional[int] = None
    completion_status: Optional[str] = None
    plant_ids: Optional[list[int]] = None


class DailyLogRead(DailyLogBase):
    id: int
    user_id: int
    created_at: datetime
    plants: list[LogPlantRead] = Field(default_factory=list)
    watering_events: list[WateringEventRead] = Field(default_factory=list)
    photo_urls: list[str] = Field(default_factory=list)
    photo_count: int = 0


class WateringEventCreate(APIModel):
    date: date_type
    plant_id: Optional[int] = None
    planter_id: Optional[int] = None
    daily_log_id: Optional[int] = None
    watered: bool = True
    until_runoff: bool = False
    notes: Optional[str] = None
