from __future__ import annotations

import json
import re
from typing import Any

from app.llm.base import AnalysisRequest, AnalysisResult, FollowupQuestion


def build_system_prompt(request: AnalysisRequest) -> str:
    def fmt(value: Any, suffix: str = "") -> str:
        return f"{value}{suffix}" if value is not None else "לא ידוע"

    location = request.extra_context.get("location")
    last_watered = request.extra_context.get("last_watered")
    name_he = request.plant_name_he or request.plant_slug
    name_en = request.plant_name_en or ""
    location_parts = [part for part in (request.planter_name, location) if part]
    location_text = ", ".join(location_parts) if location_parts else "לא ידוע"
    notes_block = f"\n- הערות משתמש: {request.notes}" if request.notes else ""

    return f"""אתה מומחה לגידול צמחים עם ניסיון בגינון עירוני ובלקונות בישראל.
תפקידך לנתח תמונות של צמחים ולספק הערכת בריאות מובנית.

הקשר הצמח:
- שם: {name_he} ({name_en})
- מיקום: {location_text}
- השקיה אחרונה: {fmt(last_watered)}
- טמפרטורה: {fmt(request.temperature_c, "°C")}
- לחות קרקע: {fmt(request.soil_moisture_pct, "%")}
- שעות אור: {fmt(request.sun_hours)}{notes_block}

נתח את התמונה/ות ועיין בהקשר למעלה. החזר JSON תקין בלבד (ללא תוכן אחר) בפורמט הבא:
{{
  "status": "healthy|caution|stress|critical",
  "summary": "סיכום קצר במשפט אחד",
  "observations": ["תצפית 1", "תצפית 2"],
  "issues": ["בעיה 1"],
  "recommended_action": "פעולה אחת מומלצת",
  "uncertainty": "מה לא בטוח בהערכה זו (אם יש)",
  "confidence": 0.0,
  "follow_up_questions": [
    {{"question": "...", "reason": "...", "options": ["...", "..."]}}
  ]
}}"""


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
        return None
    return result if isinstance(result, dict) else None
