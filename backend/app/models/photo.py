from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Date
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class PhotoEntry(Base):
    __tablename__ = "photo_entries"
    id: Mapped[int] = mapped_column(primary_key=True)
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    storage_key: Mapped[str] = mapped_column(String(256))
    image_url: Mapped[Optional[str]] = mapped_column(Text)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(Text)
    thumbnail_key: Mapped[Optional[str]] = mapped_column(String(256))
    mime_type: Mapped[str] = mapped_column(String(64))
    capture_date: Mapped[Optional[date]] = mapped_column(Date)
    view_type: Mapped[Optional[str]] = mapped_column(String(32))
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    daily_log: Mapped[Optional["DailyLog"]] = relationship(back_populates="photos")
    analyses: Mapped[list["AIAnalysis"]] = relationship(secondary="analysis_photos", back_populates="photos")
