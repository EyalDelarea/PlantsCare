from typing import Optional
from sqlalchemy import String, Integer, ForeignKey, Text, JSON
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
    balcony: Mapped["Balcony"] = relationship(back_populates="planters")
    plants: Mapped[list["Plant"]] = relationship(back_populates="planter", order_by="Plant.position_index")

class CareProfile(Base):
    __tablename__ = "care_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    species: Mapped[str] = mapped_column(String(128), unique=True)
    light_notes: Mapped[Optional[str]] = mapped_column(Text)
    watering_notes: Mapped[Optional[str]] = mapped_column(Text)
    heat_notes: Mapped[Optional[str]] = mapped_column(Text)
    risk_notes: Mapped[Optional[str]] = mapped_column(Text)
    followup_question_templates: Mapped[Optional[dict]] = mapped_column(JSON)
    source_version: Mapped[Optional[str]] = mapped_column(String(32))

class Plant(Base):
    __tablename__ = "plants"
    id: Mapped[int] = mapped_column(primary_key=True)
    planter_id: Mapped[int] = mapped_column(ForeignKey("planters.id"))
    position_index: Mapped[int] = mapped_column(Integer)
    name_en: Mapped[str] = mapped_column(String(128))
    name_he: Mapped[str] = mapped_column(String(128))
    species: Mapped[str] = mapped_column(String(128))
    care_profile_id: Mapped[Optional[int]] = mapped_column(ForeignKey("care_profiles.id"))
    sun_tolerance: Mapped[Optional[str]] = mapped_column(String(64))
    heat_sensitivity: Mapped[Optional[str]] = mapped_column(String(64))
    watering_style: Mapped[Optional[str]] = mapped_column(String(64))
    toxicity_warning: Mapped[Optional[str]] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(default=True)
    ai_monitoring_rules: Mapped[Optional[dict]] = mapped_column(JSON)
    planter: Mapped["Planter"] = relationship(back_populates="plants")
    care_profile: Mapped[Optional["CareProfile"]] = relationship()
    status_history: Mapped[list["PlantStatusHistory"]] = relationship(
        "PlantStatusHistory", back_populates="plant"
    )
