from datetime import date, datetime
from typing import Optional

from app.schemas.balcony import APIModel


class PhotoEntryRead(APIModel):
    id: int
    daily_log_id: Optional[int] = None
    plant_id: Optional[int] = None
    planter_id: Optional[int] = None
    analysis_id: Optional[int] = None
    storage_key: str
    image_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    mime_type: str
    capture_date: Optional[date] = None
    view_type: Optional[str] = None
    uploaded_at: datetime
