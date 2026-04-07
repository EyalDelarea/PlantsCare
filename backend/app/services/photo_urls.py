from __future__ import annotations

from datetime import datetime


def versioned_photo_url(url: str | None, uploaded_at: datetime | None) -> str | None:
    if url is None or uploaded_at is None:
        return url

    if not url.startswith("/api/backend/photos/"):
        return url

    separator = "&" if "?" in url else "?"
    version = uploaded_at.strftime("%Y%m%dT%H%M%S%f")
    return f"{url}{separator}v={version}"
