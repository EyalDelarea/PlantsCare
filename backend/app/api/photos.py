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
from app.models import AIAnalysis, DailyLog, PhotoEntry, Plant, PlantStatusHistory
from app.schemas.photo import PhotoEntryRead
from app.services.photo_urls import versioned_photo_url
from app.services.storage import StorageError, StorageService, get_storage_service

router = APIRouter(prefix="/api/photos", tags=["photos"])


def get_storage() -> StorageService:
    return get_storage_service()


def _proxy_asset_path(photo_id: int, variant: str) -> str:
    return f"/api/backend/photos/{photo_id}/{variant}"


def _serialize_photo(photo: PhotoEntry, *, analysis_id: int | None = None) -> PhotoEntryRead:
    image_url = versioned_photo_url(photo.image_url or _proxy_asset_path(photo.id, "image"), photo.uploaded_at)
    thumbnail_url = versioned_photo_url(photo.thumbnail_url or photo.image_url or _proxy_asset_path(photo.id, "image"), photo.uploaded_at)
    return PhotoEntryRead(
        id=photo.id,
        daily_log_id=photo.daily_log_id,
        plant_id=photo.plant_id,
        planter_id=photo.planter_id,
        analysis_id=analysis_id,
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


def _resolve_plant_with_planter(
    db: Session,
    *,
    plant_id: int,
    planter_id: int | None,
) -> tuple[Plant, int | None]:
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

    return plant, resolved_planter_id


def _resolve_log_with_plant(
    db: Session,
    *,
    daily_log_id: int,
    plant_id: int,
    planter_id: int | None,
) -> tuple[DailyLog, Plant, int | None]:
    log = db.execute(
        select(DailyLog)
        .where(DailyLog.id == daily_log_id)
        .options(selectinload(DailyLog.plants))
    ).scalars().first()
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Log not found")

    plant, resolved_planter_id = _resolve_plant_with_planter(
        db,
        plant_id=plant_id,
        planter_id=planter_id,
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


def _build_initial_review_summary(plant: Plant, photo_count: int) -> str:
    if photo_count <= 1:
        return (
            f"נשמר צילום ראשון של {plant.name_he}. הוכנה סקירה ראשונית מהתיעוד החדש, "
            "ואפשר להמשיך גם עם צילום יחיד כרגע."
        )

    return (
        f"נשמרו {photo_count} תמונות של {plant.name_he}. הסקירה הראשונית עודכנה, "
        "ועכשיו יש יותר חומר להשוואה עתידית."
    )


def _upsert_initial_review(
    db: Session,
    *,
    log: DailyLog,
    plant: Plant,
    planter_id: int | None,
    capture_date: date | None,
    photo_count: int,
) -> None:
    review_date = capture_date or log.date
    summary = _build_initial_review_summary(plant, photo_count)
    observations = [
        "התמונה נשמרה בשרת ונקשרה לצמח הנבחר.",
        "הסקירה הראשונית זמינה מיד גם מתוך צילום יחיד.",
    ]
    if photo_count > 1:
        observations.append("נשמרו כמה זוויות, כך שנוצר בסיס טוב יותר להשוואה עתידית.")

    analysis = db.execute(
        select(AIAnalysis)
        .where(AIAnalysis.daily_log_id == log.id, AIAnalysis.plant_id == plant.id)
        .order_by(AIAnalysis.id.desc())
    ).scalars().first()

    if analysis is None:
        analysis = AIAnalysis(
          daily_log_id=log.id,
          plant_id=plant.id,
          planter_id=planter_id,
        )
        db.add(analysis)

    analysis.ai_summary = summary
    analysis.observations = observations
    analysis.issues = []
    analysis.confidence_score = 0.42 if photo_count == 1 else 0.58
    analysis.recommended_action = (
        "אפשר להמשיך ולשלוח. אם תרצה לדייק השוואות בעתיד, צלם שוב מאותה זווית גם בבדיקה הבאה."
    )
    analysis.uncertainty = "זו סקירה ראשונית שנגזרת מהעלאה מיידית, לפני חיבור ניתוח חזותי מלא."
    analysis.follow_up_questions = []
    analysis.requires_followup = False
    analysis.status = "pending"
    analysis.raw_response = None

    status_entry = db.execute(
        select(PlantStatusHistory)
        .where(
            PlantStatusHistory.plant_id == plant.id,
            PlantStatusHistory.date == review_date,
            PlantStatusHistory.source == "upload",
        )
        .order_by(PlantStatusHistory.id.desc())
    ).scalars().first()

    if status_entry is None:
        status_entry = PlantStatusHistory(
            plant_id=plant.id,
            date=review_date,
            source="upload",
        )
        db.add(status_entry)

    status_entry.status = "מעקב"
    status_entry.label = "סקירה ראשונית"
    status_entry.note = (
        "נשמר תיעוד חדש לצמח והסקירה הראשונית זמינה מיד מתוך ההעלאה האחרונה."
    )
    status_entry.tone = "primary"


def _latest_analysis_photos(
    db: Session,
    *,
    plant_id: int,
    daily_log_id: int | None,
    capture_date: date | None,
) -> list[PhotoEntry]:
    query = select(PhotoEntry).where(PhotoEntry.plant_id == plant_id)
    if daily_log_id is not None:
        query = query.where(PhotoEntry.daily_log_id == daily_log_id)
    else:
        query = query.where(PhotoEntry.daily_log_id.is_(None))
        if capture_date is not None:
            query = query.where(PhotoEntry.capture_date == capture_date)

    return (
        db.execute(query.order_by(PhotoEntry.uploaded_at.desc(), PhotoEntry.id.desc()).limit(3))
        .scalars()
        .all()
    )


@router.post("", response_model=list[PhotoEntryRead], status_code=status.HTTP_201_CREATED)
async def upload_photos(
    daily_log_id: int | None = Form(None),
    plant_id: int = Form(...),
    planter_id: int | None = Form(None),
    capture_date: date | None = Form(None),
    view_type: str | None = Form(None),
    queue_analysis: bool = Form(default=True),
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    storage: StorageService = Depends(get_storage),
) -> list[PhotoEntryRead]:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one file is required",
        )

    log: DailyLog | None = None
    if daily_log_id is not None:
        log, plant, resolved_planter_id = _resolve_log_with_plant(
            db,
            daily_log_id=daily_log_id,
            plant_id=plant_id,
            planter_id=planter_id,
        )
    else:
        plant, resolved_planter_id = _resolve_plant_with_planter(
            db,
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
            metadata = {
                "plant_slug": plant.slug,
            }
            if log is not None:
                metadata["daily_log_id"] = str(log.id)

            storage.upload_bytes(
                key,
                file_bytes,
                content_type=content_type,
                metadata=metadata,
            )
        except StorageError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

        photo = PhotoEntry(
            daily_log_id=log.id if log is not None else None,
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

    pending_analysis: AIAnalysis | None = None
    if log is not None:
        existing_photo_count = db.execute(
            select(PhotoEntry)
            .where(PhotoEntry.daily_log_id == log.id, PhotoEntry.plant_id == plant.id)
            .order_by(PhotoEntry.id.desc())
        ).scalars().all()

        _upsert_initial_review(
            db,
            log=log,
            plant=plant,
            planter_id=resolved_planter_id,
            capture_date=capture_date,
            photo_count=len(existing_photo_count),
        )
        pending_analysis = (
            db.execute(
                select(AIAnalysis)
                .where(AIAnalysis.daily_log_id == log.id, AIAnalysis.plant_id == plant.id)
                .order_by(AIAnalysis.id.desc())
            )
            .scalars()
            .first()
        )
    else:
        pending_analysis = AIAnalysis(
            daily_log_id=None,
            plant_id=plant.id,
            planter_id=resolved_planter_id,
            status="pending",
            raw_response=None,
        )
        db.add(pending_analysis)
        db.flush()

    if pending_analysis is not None:
        pending_analysis.photos = _latest_analysis_photos(
            db,
            plant_id=plant.id,
            daily_log_id=log.id if log is not None else None,
            capture_date=capture_date,
        )

    db.commit()

    analysis_id = pending_analysis.id if pending_analysis is not None else None
    if pending_analysis is not None and queue_analysis:
        from app.tasks.analysis import run_analysis as _run_analysis

        _run_analysis.delay(pending_analysis.id)

    for photo in stored_entries:
        db.refresh(photo)

    return [_serialize_photo(photo, analysis_id=analysis_id) for photo in stored_entries]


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
        headers={"Cache-Control": "private, no-store, max-age=0"},
    )


@router.delete("/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_photo(
    photo_id: int,
    db: Session = Depends(get_db),
    storage: StorageService = Depends(get_storage),
) -> None:
    photo = _load_photo_or_404(db, photo_id)
    # Delete main image from storage
    if photo.storage_key:
        try:
            storage.delete(photo.storage_key)
        except Exception:
            pass  # best-effort; proceed with DB delete
    # Delete thumbnail from storage (only if separate key)
    if photo.thumbnail_key and photo.thumbnail_key != photo.storage_key:
        try:
            storage.delete(photo.thumbnail_key)
        except Exception:
            pass
    db.delete(photo)
    db.commit()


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
