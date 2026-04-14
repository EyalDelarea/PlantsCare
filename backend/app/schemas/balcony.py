from datetime import date, datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class PlantStatusHistoryRead(APIModel):
    id: int
    plant_id: int
    status: str
    label: Optional[str] = None
    note: Optional[str] = None
    tone: Optional[str] = None
    date: date
    source: str


class CareProfileRead(APIModel):
    id: int
    species: str
    light: Optional[str] = None
    watering: Optional[str] = None
    heat: Optional[str] = None
    toxicity: Optional[str] = None
    notes: list[str] = Field(default_factory=list)
    followup_question_templates: Optional[dict[str, Any]] = None
    source_version: Optional[str] = None


class MetricsRead(APIModel):
    temperature_c: Optional[int] = None
    soil_moisture_pct: Optional[int] = None
    sun_hours: Optional[float] = None


class PlantGalleryEntryRead(APIModel):
    id: int
    image_url: str
    thumbnail_url: Optional[str] = None
    capture_date: Optional[date] = None
    view_type: Optional[str] = None
    uploaded_at: datetime


class PlanterRefRead(APIModel):
    id: int
    name: str
    order_index: int
    location_description: Optional[str] = None


class PlantRead(APIModel):
    id: int
    slug: str
    planter_id: Optional[int] = None
    planter_name: Optional[str] = None
    position_index: int
    position_label: str
    name_en: str
    name_he: str
    species: str
    planted_at: Optional[date] = None
    status: str
    image: Optional[str] = None
    last_watered: Optional[date] = None
    last_checked_at: Optional[date] = None
    ai_summary: Optional[str] = None
    location: str
    toxicity_warning: Optional[str] = None
    care_warning: Optional[str] = None


class WateringHistoryRead(APIModel):
    id: int
    date: date
    watered: bool
    notes: Optional[str] = None


class PlantDetailRead(PlantRead):
    analysis_id: Optional[int] = None
    analysis_status: Optional[str] = None
    trend: Optional[str] = None
    planter: Optional[PlanterRefRead] = None
    active: bool
    toxicity_warning: Optional[str] = None
    ai_monitoring_rules: Optional[dict[str, Any]] = None
    gallery: list[PlantGalleryEntryRead] = Field(default_factory=list)
    observations: list[str] = Field(default_factory=list)
    issues: list[str] = Field(default_factory=list)
    recommended_action: Optional[str] = None
    confidence: Optional[float] = None
    uncertainty: Optional[str] = None
    observed_changes: Optional[str] = None
    follow_up_questions: list[str] = Field(default_factory=list)
    request_better_photo: bool = False
    care_profile: Optional[CareProfileRead] = None
    metrics: Optional[MetricsRead] = None
    timeline: list[PlantStatusHistoryRead] = Field(default_factory=list)
    watering_history: list[WateringHistoryRead] = Field(default_factory=list)


class PlantUpdate(APIModel):
    planted_at: Optional[date] = None


class PlanterRead(APIModel):
    id: int
    balcony_id: int
    name: str
    order_index: int
    location_description: Optional[str] = None
    notes: Optional[str] = None
    ai_notes: list[str] = Field(default_factory=list)
    status: str
    summary: Optional[str] = None
    plants: list[PlantRead] = Field(default_factory=list)


class BalconyRead(APIModel):
    id: int
    name: str
    location: str
    orientation: str
    planters: list[PlanterRead] = Field(default_factory=list)
