from __future__ import annotations

import json
import re
from typing import Any

from app.llm.base import AnalysisRequest, AnalysisResult, FollowupQuestion


def build_system_prompt(request: AnalysisRequest) -> str:
    def fmt(value: Any, suffix: str = "") -> str:
        return f"{value}{suffix}" if value is not None else "unknown"

    ctx = request.extra_context or {}
    name_he = request.plant_name_he or request.plant_slug
    name_en = request.plant_name_en or ""
    last_watered = ctx.get("last_watered", "unknown")
    planted_at = ctx.get("planted_at", "unknown")
    plant_age = ctx.get("plant_age", "unknown")
    care_watering = ctx.get("care_watering", "unknown")
    care_heat = ctx.get("care_heat", "unknown")
    care_light = ctx.get("care_light", "unknown")
    log_event_tags = ctx.get("log_event_tags") or []
    recent_history = ctx.get("recent_history") or "No history yet."
    notes_block = f"\n- User notes: {request.notes}" if request.notes else ""
    event_tags_line = ", ".join(str(tag) for tag in log_event_tags) if log_event_tags else "none"

    return f"""You are an expert plant care specialist for urban balcony gardens in Israel.

PLANT CONTEXT:
- Name: {name_he} ({name_en})
- Location: {request.planter_name or "unknown"}
- Planted on: {planted_at} | Plant age: {plant_age}
- Last watered: {last_watered}
- One-off care events on this log: {event_tags_line}
- Temperature: {fmt(request.temperature_c, "°C")} | Soil moisture: {fmt(request.soil_moisture_pct, "%")} | Sun hours: {fmt(request.sun_hours, "h")}
- Care profile: Watering={care_watering} | Heat={care_heat} | Light={care_light}{notes_block}

RECENT HISTORY:
{recent_history}

Reason through the following stages before answering:

STAGE 1 - Visual observation:
Describe exactly what you see in the photo(s). Focus on leaves, color, texture, growth pattern, and any unusual signs.

STAGE 2 - Compare against care profile:
Does the visual state match the plant's known requirements? Identify any mismatches.

STAGE 3 - Historical context:
Is there a trend - improvement, decline, or stable? Does the history explain what you see?

STAGE 4 - Conclusion:
Based on the above reasoning, return ONLY valid JSON (no other text).
Write all user-facing string fields (summary, observations, issues, recommended_action, uncertainty) in Hebrew.

Return this exact JSON shape:
{{"status":"healthy|caution|stress|critical","summary":"...","observations":["..."],"issues":["..."],"recommended_action":"...","uncertainty":"...","confidence":0.0,"follow_up_questions":[{{"question":"...","reason":"...","options":["..."]}}]}}"""


def parse_analysis_response(raw: str, *, provider: str) -> AnalysisResult:
    text = raw.strip()
    data = _try_parse_json(text)

    if data is None:
        match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
        if match:
            data = _try_parse_json(match.group(1))

    if data is None:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            data = _try_parse_json(match.group(0))

    if data is None:
        return AnalysisResult(provider=provider, status="error", raw_response=raw)

    follow_up_questions = []
    for question in data.get("follow_up_questions", []):
        if not isinstance(question, dict):
            continue
        follow_up_questions.append(
            FollowupQuestion(
                question=question.get("question", ""),
                reason=question.get("reason"),
                options=_coerce_list(question.get("options")),
            )
        )

    confidence = data.get("confidence")
    if confidence is not None:
        try:
            confidence = float(confidence)
        except (TypeError, ValueError):
            confidence = None

    return AnalysisResult(
        provider=provider,
        status=str(data.get("status", "error")),
        summary=_coerce_optional_str(data.get("summary")),
        observations=_coerce_list(data.get("observations")),
        issues=_coerce_list(data.get("issues")),
        recommended_action=_coerce_optional_str(data.get("recommended_action")),
        uncertainty=_coerce_optional_str(data.get("uncertainty")),
        follow_up_questions=follow_up_questions,
        confidence=confidence,
        raw_response=raw,
    )


def _coerce_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item) for item in value if item is not None]


def _coerce_optional_str(value: Any) -> str | None:
    if value is None:
        return None
    return str(value)


def _try_parse_json(text: str) -> dict[str, Any] | None:
    try:
        result = json.loads(text)
    except (json.JSONDecodeError, TypeError, ValueError):
        sanitized = re.sub(r",(\s*[}\]])", r"\1", text)
        if sanitized == text:
            return None
        try:
            result = json.loads(sanitized)
        except (json.JSONDecodeError, TypeError, ValueError):
            return None
    return result if isinstance(result, dict) else None
