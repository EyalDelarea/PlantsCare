from __future__ import annotations

from io import BytesIO

from app.services.storage import get_storage_service
from app.tasks.celery_app import celery_app


@celery_app.task(name="app.tasks.thumbnail.generate_thumbnail")
def generate_thumbnail(
    source_key: str,
    thumbnail_key: str | None = None,
    *,
    size: int = 512,
) -> dict[str, str]:
    try:
        from PIL import Image, ImageOps
    except ModuleNotFoundError as exc:
        raise RuntimeError(
            "Pillow is required to generate thumbnails. Install the backend dependencies "
            "or run this task in the full backend environment."
        ) from exc

    storage = get_storage_service()
    resolved_thumbnail_key = thumbnail_key or storage.build_thumbnail_key(source_key)

    image_bytes = storage.download_bytes(source_key)
    with Image.open(BytesIO(image_bytes)) as image:
        image = ImageOps.exif_transpose(image)
        image.thumbnail((size, size))
        if image.mode not in {"RGB", "L"}:
            image = image.convert("RGB")
        output = BytesIO()
        image.save(output, format="JPEG", quality=85, optimize=True)

    storage.upload_bytes(
        resolved_thumbnail_key,
        output.getvalue(),
        content_type="image/jpeg",
    )
    return {
        "status": "ok",
        "source_key": source_key,
        "thumbnail_key": resolved_thumbnail_key,
        "bucket": storage.bucket,
    }
