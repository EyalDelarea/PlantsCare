from __future__ import annotations

from typing import Any

_REQUEST_BETTER_PHOTO_REASONS = {
    "request_better_photo",
    "request-better-photo",
    "request better photo",
}


def has_request_better_photo_signal(follow_up_questions: Any) -> bool:
    if not isinstance(follow_up_questions, list):
        return False

    for item in follow_up_questions:
        if not isinstance(item, dict):
            continue

        reason = item.get("reason")
        if not isinstance(reason, str):
            continue

        if reason.strip().lower() in _REQUEST_BETTER_PHOTO_REASONS:
            return True

    return False
