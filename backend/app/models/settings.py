from sqlalchemy import Boolean, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# Single-row settings table. Always use id=1.
class SystemSettings(Base):
    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    heat_wave_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
