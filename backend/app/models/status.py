from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Date
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class PlantStatusHistory(Base):
    __tablename__ = "plant_status_history"
    id: Mapped[int] = mapped_column(primary_key=True)
    plant_id: Mapped[int] = mapped_column(ForeignKey("plants.id"))
    # Hebrew status string e.g. "חיוני", "מעקב", "צמא", "עומס חום", "דישון", "לא ודאי"
    status: Mapped[str] = mapped_column(String(64))
    # Short Hebrew label for timeline display e.g. "איזון טוב", "ירידת לחות"
    label: Mapped[Optional[str]] = mapped_column(String(128))
    # Longer description text
    note: Mapped[Optional[str]] = mapped_column(Text)
    # Display tone for colour coding: primary / secondary / tertiary
    tone: Mapped[Optional[str]] = mapped_column(String(32))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    source: Mapped[str] = mapped_column(String(16), default="manual")
    plant: Mapped["Plant"] = relationship(back_populates="status_history")


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(String(64))
    message: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
