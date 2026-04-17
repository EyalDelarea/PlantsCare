from datetime import date as date_type, datetime
from typing import Optional

from pydantic import Field, field_validator

from app.schemas.balcony import APIModel

LOG_EVENT_TAGS = (
    "fertilized",
    "repotted",
    "treated_for_pests",
    "new_plant_added",
    "pruned",
)


def _normalize_event_tags(value: list[str]) -> list[str]:
    seen: set[str] = set()
    normalized: list[str] = []

    for tag in value:
        normalized_tag = str(tag).strip()
        if normalized_tag not in LOG_EVENT_TAGS:
            raise ValueError(f"Unsupported log event tag: {normalized_tag}")
        if normalized_tag in seen:
            continue
        seen.add(normalized_tag)
        normalized.append(normalized_tag)

    return normalized


class LogPlantRead(APIModel):
    id: int
    slug: str
    name_he: str
    name_en: str
    planter_id: Optional[int] = None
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
    event_tags: list[str] = Field(default_factory=list)
    temperature_c: Optional[int] = None
    completion_status: str = "draft"

    @field_validator("event_tags")
    @classmethod
    def validate_event_tags(cls, value: list[str]) -> list[str]:
        return _normalize_event_tags(value)


class DailyLogCreate(DailyLogBase):
    plant_ids: list[int] = Field(default_factory=list)
    photo_ids: list[int] = Field(default_factory=list)

    @field_validator("photo_ids")
    @classmethod
    def validate_photo_ids(cls, value: list[int]) -> list[int]:
        seen: set[int] = set()
        normalized: list[int] = []
        for photo_id in value:
            normalized_id = int(photo_id)
            if normalized_id <= 0:
                raise ValueError("photo_ids must contain positive integers")
            if normalized_id in seen:
                continue
            seen.add(normalized_id)
            normalized.append(normalized_id)
        return normalized


class DailyLogUpdate(APIModel):
    date: Optional[date_type] = None
    summary: Optional[str] = None
    user_notes: Optional[str] = None
    event_tags: Optional[list[str]] = None
    temperature_c: Optional[int] = None
    completion_status: Optional[str] = None
    plant_ids: Optional[list[int]] = None
    photo_ids: Optional[list[int]] = None

    @field_validator("event_tags")
    @classmethod
    def validate_optional_event_tags(cls, value: Optional[list[str]]) -> Optional[list[str]]:
        if value is None:
            return None
        return _normalize_event_tags(value)

    @field_validator("photo_ids")
    @classmethod
    def validate_optional_photo_ids(cls, value: Optional[list[int]]) -> Optional[list[int]]:
        if value is None:
            return None
        seen: set[int] = set()
        normalized: list[int] = []
        for photo_id in value:
            normalized_id = int(photo_id)
            if normalized_id <= 0:
                raise ValueError("photo_ids must contain positive integers")
            if normalized_id in seen:
                continue
            seen.add(normalized_id)
            normalized.append(normalized_id)
        return normalized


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
