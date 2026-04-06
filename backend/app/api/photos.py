from __future__ import annotations

from datetime import date, datetime
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.deps import get_db
from app.models import DailyLog, PhotoEntry, Plant
from app.schemas.photo import PhotoEntryRead
from app.services.storage import StorageError, StorageService, get_storage_service

router = APIRouter(prefix="/api/photos", tags=["photos"])


def get_storage() -> StorageService:
    return get_storage_service()


def _proxy_asset_path(photo_id: int, variant: str) -> str:
    return f"/api/backend/photos/{photo_id}/{variant}"


def _serialize_photo(photo: PhotoEntry) -> PhotoEntryRead:
    image_url = photo.image_url or _proxy_asset_path(photo.id, "image")
    thumbnail_url = photo.thumbnail_url or image_url
    return PhotoEntryRead(
        id=photo.id,
        daily_log_id=photo.daily_log_id,
        plant_id=photo.plant_id,
        planter_id=photo.planter_id,
        storage_key=photo.storage_key,
        image_url=image_url,
        thumbnail_url=thumbnail_url,
        mime_type=photo.mime_type,
        capture_date=photo.capture_date,
        view_type=photo.view_type,
        uploaded_at=photo.uploaded_at,
    )


def _thumbnail_bytes(data: bytes) -> bytes | None:
    try:
        from PIL import Image, ImageOps
    except ModuleNotFoundError:
        return None

    try:
        with Image.open(BytesIO(data)) as image:
            image = ImageOps.exif_transpose(image)
            image.thumbnail((512, 512))
            if image.mode not in {"RGB", "L"}:
                image = image.convert("RGB")
            output = BytesIO()
            image.save(output, format="JPEG", quality=85, optimize=True)
            return output.getvalue()
    except Exception:
        return None


def _resolve_log_with_plant(
    db: Session,
    *,
    daily_log_id: int,
    plant_id: int,
    planter_id: int | None,
) -> tuple[DailyLog, Plant, int]:
    log = db.execute(
        select(DailyLog)
        .where(DailyLog.id == daily_log_id)
        .options(selectinload(DailyLog.plants))
    ).scalars().first()
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    plant = db.execute(
        select(Plant).options(selectinload(Plant.planter)).where(Plant.id == plant_id)
    ).scalars().first()
    if plant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plant not found")

    resolved_planter_id = planter_id if planter_id is not None else plant.planter_id
    if resolved_planter_id != plant.planter_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plant and planter do not match",
        )

    if not any(existing.id == plant.id for existing in log.plants):
        log.plants.append(plant)

    return log, plant, resolved_planter_id


def _build_storage_key(plant_slug: str, filename: str | None, mime_type: str) -> str:
    extension = Path(filename or "").suffix.lower()
    if not extension:
        if mime_type == "image/png":
            extension = ".png"
        elif mime_type == "image/webp":
            extension = ".webp"
        else:
            extension = ".jpg"
    stamp = datetime.utcnow().strftime("%Y/%m/%d")
    return f"photos/{plant_slug}/{stamp}/{uuid4().hex}{extension}"


@router.post("", response_model=list[PhotoEntryRead], status_code=status.HTTP_201_CREATED)
async def upload_photos(
    daily_log_id: int = Form(...),
    plant_id: int = Form(...),
    planter_id: int | None = Form(None),
    capture_date: date | None = Form(None),
    view_type: str | None = Form(None),
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    storage: StorageService = Depends(get_storage),
) -> list[PhotoEntryRead]:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one file is required",
        )

    log, plant, resolved_planter_id = _resolve_log_with_plant(
        db,
        daily_log_id=daily_log_id,
        plant_id=plant_id,
        planter_id=planter_id,
    )

    stored_entries: list[PhotoEntry] = []

    try:
        storage.ensure_bucket()
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    for upload in files:
        content_type = upload.content_type or "application/octet-stream"
        if not content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only image uploads are supported",
            )

        file_bytes = await upload.read()
        if not file_bytes:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")

        key = _build_storage_key(plant.slug, upload.filename, content_type)

        try:
            storage.upload_bytes(
                key,
                file_bytes,
                content_type=content_type,
                metadata={
                    "plant_slug": plant.slug,
                    "daily_log_id": str(log.id),
                },
            )
        except StorageError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

        photo = PhotoEntry(
            daily_log_id=log.id,
            plant_id=plant.id,
            planter_id=resolved_planter_id,
            storage_key=key,
            mime_type=content_type,
            capture_date=capture_date,
            view_type=view_type or "review",
            uploaded_at=datetime.utcnow(),
        )
        db.add(photo)
        db.flush()

        photo.image_url = _proxy_asset_path(photo.id, "image")

        thumbnail_bytes = _thumbnail_bytes(file_bytes)
        if thumbnail_bytes is not None:
            thumbnail_key = storage.build_thumbnail_key(key)
            try:
                storage.upload_bytes(
                    thumbnail_key,
                    thumbnail_bytes,
                    content_type="image/jpeg",
                )
            except StorageError as exc:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=str(exc),
                ) from exc
            photo.thumbnail_key = thumbnail_key
            photo.thumbnail_url = _proxy_asset_path(photo.id, "thumbnail")
        else:
            photo.thumbnail_key = None
            photo.thumbnail_url = photo.image_url

        stored_entries.append(photo)

    db.commit()
    for photo in stored_entries:
        db.refresh(photo)

    return [_serialize_photo(photo) for photo in stored_entries]


def _load_photo_or_404(db: Session, photo_id: int) -> PhotoEntry:
    photo = db.execute(select(PhotoEntry).where(PhotoEntry.id == photo_id)).scalars().first()
    if photo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")
    return photo


def _stream_photo_bytes(
    *,
    db: Session,
    storage: StorageService,
    photo_id: int,
    variant: str,
) -> Response:
    photo = _load_photo_or_404(db, photo_id)
    key = photo.storage_key if variant == "image" or not photo.thumbnail_key else photo.thumbnail_key
    media_type = photo.mime_type if variant == "image" or not photo.thumbnail_key else "image/jpeg"

    try:
        payload = storage.download_bytes(key)
    except StorageError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    return Response(
        content=payload,
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.get("/{photo_id}/image")
def read_photo_image(
    photo_id: int,
    db: Session = Depends(get_db),
    storage: StorageService = Depends(get_storage),
) -> Response:
    return _stream_photo_bytes(db=db, storage=storage, photo_id=photo_id, variant="image")


@router.get("/{photo_id}/thumbnail")
def read_photo_thumbnail(
    photo_id: int,
    db: Session = Depends(get_db),
    storage: StorageService = Depends(get_storage),
) -> Response:
    return _stream_photo_bytes(db=db, storage=storage, photo_id=photo_id, variant="thumbnail")
