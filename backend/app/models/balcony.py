from datetime import date
from typing import Optional

from sqlalchemy import Date, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Balcony(Base):
    __tablename__ = "balconies"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    location: Mapped[str] = mapped_column(String(128))
    orientation: Mapped[str] = mapped_column(String(64))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    planters: Mapped[list["Planter"]] = relationship(back_populates="balcony", order_by="Planter.order_index")


class Planter(Base):
    __tablename__ = "planters"
    id: Mapped[int] = mapped_column(primary_key=True)
    balcony_id: Mapped[int] = mapped_column(ForeignKey("balconies.id"))
    name: Mapped[str] = mapped_column(String(128))
    order_index: Mapped[int] = mapped_column(Integer)
    location_description: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    # Array of Hebrew AI note strings shown on planter detail page
    ai_notes: Mapped[Optional[list]] = mapped_column(JSON)
    balcony: Mapped["Balcony"] = relationship(back_populates="planters")
    plants: Mapped[list["Plant"]] = relationship(back_populates="planter", order_by="Plant.position_index")


class CareProfile(Base):
    __tablename__ = "care_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    species: Mapped[str] = mapped_column(String(128), unique=True)
    # Short Hebrew strings displayed directly in FE careProfile fields
    light: Mapped[Optional[str]] = mapped_column(String(128))
    watering: Mapped[Optional[str]] = mapped_column(Text)
    heat: Mapped[Optional[str]] = mapped_column(String(128))
    toxicity: Mapped[Optional[str]] = mapped_column(String(128))
    # Array of Hebrew note strings
    notes: Mapped[Optional[list]] = mapped_column(JSON)
    followup_question_templates: Mapped[Optional[dict]] = mapped_column(JSON)
    source_version: Mapped[Optional[str]] = mapped_column(String(32))


class Plant(Base):
    __tablename__ = "plants"
    id: Mapped[int] = mapped_column(primary_key=True)
    # String slug used as route param (e.g. "white-chrysanthemum") — must match FE mock-data IDs
    slug: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    position_index: Mapped[int] = mapped_column(Integer)
    # Hebrew position label: ימין / מרכז / שמאל / פינה
    position_label: Mapped[str] = mapped_column(String(32), default="ימין")
    name_en: Mapped[str] = mapped_column(String(128))
    name_he: Mapped[str] = mapped_column(String(128))
    species: Mapped[str] = mapped_column(String(128))
    planted_at: Mapped[Optional[date]] = mapped_column(Date)
    care_profile_id: Mapped[Optional[int]] = mapped_column(ForeignKey("care_profiles.id"))
    toxicity_warning: Mapped[Optional[str]] = mapped_column(Text)
    care_warning: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    active: Mapped[bool] = mapped_column(default=True)
    ai_monitoring_rules: Mapped[Optional[dict]] = mapped_column(JSON)
    # Latest known sensor readings — updated after each analysis
    soil_moisture_pct: Mapped[Optional[int]] = mapped_column(Integer)
    sun_hours: Mapped[Optional[float]] = mapped_column(Float)
    planter: Mapped[Optional["Planter"]] = relationship(back_populates="plants")
    care_profile: Mapped[Optional["CareProfile"]] = relationship()
    status_history: Mapped[list["PlantStatusHistory"]] = relationship(
        "PlantStatusHistory", back_populates="plant"
    )
