from datetime import datetime
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Float, Boolean, Table, Column, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

analysis_photos = Table(
    "analysis_photos",
    Base.metadata,
    Column("analysis_id", Integer, ForeignKey("ai_analyses.id"), primary_key=True),
    Column("photo_entry_id", Integer, ForeignKey("photo_entries.id"), primary_key=True),
)

class AIAnalysis(Base):
    __tablename__ = "ai_analyses"
    id: Mapped[int] = mapped_column(primary_key=True)
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    observed_signs: Mapped[Optional[str]] = mapped_column(Text)
    suspected_issues: Mapped[Optional[str]] = mapped_column(Text)
    confidence_score: Mapped[Optional[float]] = mapped_column(Float)
    final_assessment: Mapped[Optional[str]] = mapped_column(Text)
    recommended_actions: Mapped[Optional[str]] = mapped_column(Text)
    uncertainty_note: Mapped[Optional[str]] = mapped_column(Text)
    follow_up_questions: Mapped[Optional[str]] = mapped_column(Text)
    requires_followup: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(32), default="pending")
    raw_response: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    photos: Mapped[list["PhotoEntry"]] = relationship(secondary=analysis_photos, back_populates="analyses")
    followup_answers: Mapped[list["FollowupAnswer"]] = relationship(back_populates="analysis")

class FollowupAnswer(Base):
    __tablename__ = "followup_answers"
    id: Mapped[int] = mapped_column(primary_key=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("ai_analyses.id"))
    question_text: Mapped[str] = mapped_column(Text)
    answer_text: Mapped[str] = mapped_column(Text)
    answered_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    analysis: Mapped["AIAnalysis"] = relationship(back_populates="followup_answers")
