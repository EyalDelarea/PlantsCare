from __future__ import annotations

import mimetypes
import re
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import DailyLog, PhotoEntry, Plant, Planter
from app.schemas import PhotoEntryRead
from app.services.storage import StorageError, get_storage_service

router = APIRouter(prefix="/api/photos", tags=["photos"])


def _safe_filename_stem(filename: str | None) -> str:
    raw_stem = Path(filename or "upload").stem
    normalized = re.sub(r"[^A-Za-z0-9._-]+", "-", raw_stem).strip("-._")
    return normalized or "upload"


def _photo_proxy_url(photo_id: int, variant: str = "content") -> str:
    return f"/api/backend/photos/{photo_id}/{variant}"


def _serialize_photo(photo: PhotoEntry) -> PhotoEntryRead:
    return PhotoEntryRead.model_validate(photo)


def _load_log(db: Session, log_id: int) -> DailyLog | None:
    return db.execute(select(DailyLog).where(DailyLog.id == log_id)).scalars().first()


def _load_plant(db: Session, plant_id: int | None) -> Plant | None:
    if plant_id is None:
      return None
    return db.execute(select(Plant).where(Plant.id == plant_id)).scalars().first()


def _load_planter(db: Session, planter_id: int | None) -> Planter | None:
    if planter_id is None:
        return None
    return db.execute(select(Planter).where(Planter.id == planter_id)).scalars().first()


@router.post("", response_model=list[PhotoEntryRead], status_code=status.HTTP_201_CREATED)
def upload_photos(
    daily_log_id: int = Form(...),
    plant_id: int | None = Form(None),
    planter_id: int | None = Form(None),
    view_type: str | None = Form(None),
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
) -> list[PhotoEntryRead]:
    log = _load_log(db, daily_log_id)
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    plant = _load_plant(db, plant_id)
    if plant_id is not None and plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    planter = _load_planter(db, planter_id)
    if planter_id is not None and planter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planter not found")

    if not files:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one photo is required")

    storage = get_storage_service()
    try:
        storage.ensure_bucket()
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    created: list[PhotoEntry] = []
    resolved_planter_id = planter.id if planter else plant.planter_id if plant else None

    for index, upload in enumerate(files):
        content_type = upload.content_type or "application/octet-stream"
        if not content_type.startswith("image/"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only image uploads are supported")

        suffix = Path(upload.filename or "").suffix or mimetypes.guess_extension(content_type) or ".jpg"
        storage_key = (
            f"photos/log-{daily_log_id}/"
            f"plant-{plant.id if plant else 'unknown'}/"
            f"{uuid4().hex}-{_safe_filename_stem(upload.filename)}{suffix.lower()}"
        )

        try:
            upload.file.seek(0)
            stored = storage.upload_fileobj(
                storage_key,
                upload.file,
                content_type=content_type,
                metadata={"original-filename": upload.filename or "upload"},
            )
        except StorageError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

        photo = PhotoEntry(
            daily_log_id=log.id,
            plant_id=plant.id if plant else None,
            planter_id=resolved_planter_id,
            storage_key=stored.key,
            image_url="",
            thumbnail_url="",
            thumbnail_key=None,
            mime_type=content_type,
            capture_date=log.date,
            view_type=view_type or ("wide" if index == 0 else "detail"),
        )
        db.add(photo)
        db.flush()
        photo.image_url = _photo_proxy_url(photo.id, "content")
        photo.thumbnail_url = _photo_proxy_url(photo.id, "thumbnail")
        created.append(photo)

    db.commit()

    for photo in created:
        db.refresh(photo)

    return [_serialize_photo(photo) for photo in created]


def _serve_photo_variant(photo_id: int, variant: str, db: Session) -> Response:
    photo = db.execute(select(PhotoEntry).where(PhotoEntry.id == photo_id)).scalars().first()
    if not photo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")

    storage = get_storage_service()
    key = photo.thumbnail_key if variant == "thumbnail" and photo.thumbnail_key else photo.storage_key
    media_type = "image/jpeg" if variant == "thumbnail" and photo.thumbnail_key else photo.mime_type

    try:
        content = storage.download_bytes(key)
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    return Response(content=content, media_type=media_type)


@router.get("/{photo_id}/content")
def read_photo_content(photo_id: int, db: Session = Depends(get_db)) -> Response:
    return _serve_photo_variant(photo_id, "content", db)


@router.get("/{photo_id}/thumbnail")
def read_photo_thumbnail(photo_id: int, db: Session = Depends(get_db)) -> Response:
    return _serve_photo_variant(photo_id, "thumbnail", db)
