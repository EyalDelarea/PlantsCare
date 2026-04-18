from __future__ import annotations

import json
import re
from typing import Any

from app.llm.base import AnalysisRequest, AnalysisResult, FollowupQuestion, WeatherContext


def _build_species_rules_block(species: str, ai_monitoring_rules: Any, care_notes: list[str], followup_templates: Any) -> str:
    lines: list[str] = []
    species_lower = species.lower() if species else ""

    if "brachychiton" in species_lower:
        lines.append(
            "CRITICAL: Never recommend 'water more' without first confirming drainage is adequate. "
            "This species is extremely drought-tolerant and overwatering is the primary risk.\n"
            "Always check: is the soil soggy/wet? Before suggesting water, verify it is bone dry."
        )
    if "chlorophytum" in species_lower or "spider" in species_lower:
        lines.append(
            "REQUIRED: Before concluding, always assess:\n"
            "1. Is the plant in direct harsh sun? (Spider plants prefer indirect light)\n"
            "2. What water type is used? (Sensitive to fluoride/chlorine in tap water - brown tips are often water quality)"
        )
    if "chrysanthemum" in species_lower:
        lines.append(
            "NOTE: This plant is toxic to dogs. Always remind the user about pet safety if pets are present."
        )

    if ai_monitoring_rules:
        rules_str = json.dumps(ai_monitoring_rules, ensure_ascii=False) if not isinstance(ai_monitoring_rules, str) else ai_monitoring_rules
        lines.append(f"Additional monitoring instructions:\n{rules_str}")

    if care_notes:
        notes_str = "\n".join(f"  - {n}" for n in care_notes)
        lines.append(f"Plant-specific care notes:\n{notes_str}")

    if followup_templates:
        templates_str = json.dumps(followup_templates, ensure_ascii=False) if not isinstance(followup_templates, str) else followup_templates
        lines.append(f"Prefer using these follow-up question templates when asking the user:\n{templates_str}")

    return "\n\n".join(lines) if lines else "No species-specific rules."


def _format_followup_answers_block(value: Any) -> str:
    if not isinstance(value, list) or not value:
        return "none"

    lines: list[str] = []
    for item in value[-3:]:
        if not isinstance(item, dict):
            continue
        answer = str(item.get("answer") or "").strip()
        if not answer:
            continue
        question = str(item.get("question") or "").strip()
        if question:
            lines.append(f"- Q: {question}\n  A: {answer}")
        else:
            lines.append(f"- A: {answer}")

    return "\n".join(lines) if lines else "none"


_ISRAELI_CLIMATE_STATIC = """\
LOCATION & CLIMATE CONTEXT:
- Country: Israel (Mediterranean climate)
- Climate: Hot, dry summers (May–October); mild, rainy winters (November–April)
- UV: High UV intensity; direct sun is harsh, especially May–September
- Soil: Typically calcareous (limestone-based), alkaline pH; add iron chelate for acid-loving plants
- Water: Israel has limited rainfall; prefer drought-tolerant advice and avoid over-watering
- Humidity: Low in summer (20–40%); higher in coastal areas (Tel Aviv) year-round"""


def _build_climate_block(weather: "WeatherContext | None") -> str:  # type: ignore[name-defined]
    lines = [_ISRAELI_CLIMATE_STATIC]
    if weather is not None:
        lines.append(
            f"- Current conditions ({weather.location}): "
            f"{weather.temp_c}°C, {weather.humidity_pct}% humidity, "
            f"{weather.description}, {weather.season}"
        )
    return "\n".join(lines)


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

    care_notes = ctx.get("care_notes") or []
    notes_str = "\n".join(f"  - {n}" for n in care_notes) if care_notes else "none"
    followup_templates = ctx.get("followup_templates") or {}
    species = ctx.get("species", "")
    ai_monitoring_rules = ctx.get("ai_monitoring_rules")
    followup_answers_block = _format_followup_answers_block(ctx.get("followup_answers"))
    current_photo_date = ctx.get("current_photo_date")
    prior_photo_date = ctx.get("prior_photo_date")
    has_prior_photo = ctx.get("has_prior_photo", False)

    if has_prior_photo and current_photo_date and prior_photo_date:
        photo_context_block = (
            f"PHOTO CONTEXT:\n"
            f"- Current photo (first image): taken on {current_photo_date}\n"
            f"- Prior photo (last image): taken on {prior_photo_date}\n"
            f"Compare the two photos and describe visible changes."
        )
    elif has_prior_photo and prior_photo_date:
        photo_context_block = (
            f"PHOTO CONTEXT:\n"
            f"- Current photo (first image): most recent\n"
            f"- Prior photo (last image): taken on {prior_photo_date}\n"
            f"Compare the two photos and describe visible changes."
        )
    else:
        photo_context_block = "PHOTO CONTEXT:\n- Single photo available — no prior photo for comparison."

    species_rules_block = _build_species_rules_block(species, ai_monitoring_rules, care_notes, followup_templates)

    climate_block = _build_climate_block(request.weather)

    return f"""You are an expert plant care specialist for urban balcony gardens in Israel.

{climate_block}

PLANT CONTEXT:
- Name: {name_he} ({name_en})
- Location: {request.planter_name or "unknown"}
- Planted on: {planted_at} | Plant age: {plant_age}
- Last watered: {last_watered}
- One-off care events on this log: {event_tags_line}
- Temperature: {fmt(request.temperature_c, "°C")} | Soil moisture: {fmt(request.soil_moisture_pct, "%")} | Sun hours: {fmt(request.sun_hours, "h")}
- Care profile: Watering={care_watering} | Heat={care_heat} | Light={care_light}
- Care notes: {notes_str}{notes_block}

{photo_context_block}

RECENT HISTORY:
{recent_history}

FOLLOW-UP ANSWERS FROM USER:
{followup_answers_block}

SPECIES-SPECIFIC RULES:
{species_rules_block}

Reason through the following stages before answering:

STAGE 1 - Visual observation:
Describe exactly what you see in the photo(s). Focus on leaves, color, texture, growth pattern, and any unusual signs.

STAGE 2 - Compare against care profile:
Does the visual state match the plant's known requirements? Identify any mismatches.

STAGE 3 - Historical context:
Is there a trend - improvement, decline, or stable? Does the history explain what you see?
If follow-up answers were provided, integrate them as hard context.

STAGE 3b - Photo comparison (only when a prior photo is provided):
Compare the current photo with the prior photo. Describe what has visibly changed between the two photos — growth, color shifts, new damage, improved health, etc. Write this in Hebrew.
If only one photo is available, skip this stage and set observed_changes to null.

STAGE 4 - Conclusion:
Based on the above reasoning, return ONLY valid JSON (no other text).
Write all user-facing string fields (summary, observations, issues, recommended_action, uncertainty, observed_changes) in Hebrew.
If you need another image angle before concluding, add a follow-up question and set its reason exactly to "request_better_photo".
For normal clarification questions, keep reason as a short Hebrew explanation.

Return this exact JSON shape:
{{"status":"healthy|caution|stress|critical","summary":"...","observations":["..."],"issues":["..."],"recommended_action":"...","uncertainty":"...","confidence":0.0,"observed_changes":null,"follow_up_questions":[{{"question":"...","reason":"...","options":["..."]}}]}}
Set observed_changes to a Hebrew string describing visible changes between photos, or null if no prior photo was provided."""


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
        observed_changes=_coerce_optional_str(data.get("observed_changes")),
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
