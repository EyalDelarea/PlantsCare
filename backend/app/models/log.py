from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, Integer, ForeignKey, Text, Date, DateTime, Boolean, Table, Column, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

# Many-to-many: DailyLog ↔ Plant (for ActivityLogRecord.plantIds in FE)
daily_log_plants = Table(
    "daily_log_plants",
    Base.metadata,
    Column("daily_log_id", Integer, ForeignKey("daily_logs.id"), primary_key=True),
    Column("plant_id", Integer, ForeignKey("plants.id"), primary_key=True),
)


class DailyLog(Base):
    __tablename__ = "daily_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    summary: Mapped[Optional[str]] = mapped_column(Text)
    user_notes: Mapped[Optional[str]] = mapped_column(Text)
    event_tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    temperature_c: Mapped[Optional[int]] = mapped_column(Integer)
    completion_status: Mapped[str] = mapped_column(String(32), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    photos: Mapped[list["PhotoEntry"]] = relationship(back_populates="daily_log")
    watering_events: Mapped[list["WateringEvent"]] = relationship(back_populates="daily_log")
    plants: Mapped[list["Plant"]] = relationship(secondary=daily_log_plants)


class WateringEvent(Base):
    __tablename__ = "watering_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    watered: Mapped[bool] = mapped_column(Boolean, default=True)
    until_runoff: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    daily_log: Mapped[Optional["DailyLog"]] = relationship(back_populates="watering_events")
