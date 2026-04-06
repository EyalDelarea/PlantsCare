# Ollama LLM Integration — Plant Analysis

**Date:** 2026-04-06
**Target model:** `gemma4:26b` via Ollama (local, M3 MacBook 36GB RAM)

## Goal

Replace all stubbed `analyze()` methods in the LLM adapter layer with real calls. Primary provider: Ollama running Gemma 4 26B locally. The existing adapter pattern, factory, and Celery task remain unchanged — only the adapter internals get implemented.

---

## Architecture

No structural changes to the existing layer. New file: `backend/app/llm/ollama.py`. Two existing adapters also get real implementations as fallbacks: `ClaudeAdapter` and `GeminiAdapter` (Gemma 4 via Google AI Studio).

```
AnalysisService
    └── create_llm_adapter()          ← factory, unchanged
            ├── OllamaAdapter         ← NEW (primary)
            ├── ClaudeAdapter         ← implement (fallback)
            └── GeminiAdapter         ← implement (fallback, Gemma 4 via AI Studio)
```

---

## OllamaAdapter

**File:** `backend/app/llm/ollama.py`

Does NOT inherit `BaseLLMAdapter` (no API key needed for local Ollama). Implements the `LLMAdapter` protocol directly.

### Config additions (`backend/app/config.py`)

```python
ollama_base_url: str = "http://localhost:11434"
ollama_model: str = "gemma4:26b"
```

### Ollama API call

- Endpoint: `POST {ollama_base_url}/api/chat`
- Non-streaming: `"stream": false`
- Vision: images passed as base64 strings in the `images` field of the user message
- Images sourced from `request.image_urls` — fetch each URL and base64-encode before sending
- Use `httpx` (sync) for the HTTP call (already likely available in the Python env; add to requirements if not)

### Structured output

Request JSON output by instructing the model in the system prompt. Parse the assistant's response text as JSON. If parsing fails, attempt to extract a JSON block from the response using a regex fallback. If extraction also fails, return a result with `status="error"` and the raw response in `raw_response`.

### Expected JSON shape from model

```json
{
  "status": "healthy|caution|stress|critical",
  "summary": "...",
  "observations": ["...", "..."],
  "issues": ["...", "..."],
  "recommended_action": "...",
  "uncertainty": "...",
  "confidence": 0.85,
  "follow_up_questions": [
    { "question": "...", "reason": "...", "options": ["...", "..."] }
  ]
}
```

---

## System Prompt

Language: **Hebrew** (matches the app's language; all stored fields like observations/issues/recommended_action are displayed directly in the UI).

```
אתה מומחה לגידול צמחים עם ניסיון בגינון עירוני ובלקונות בישראל.
תפקידך לנתח תמונות של צמחים ולספק הערכת בריאות מובנית.

הקשר הצמח:
- שם: {plant_name_he} ({plant_name_en})
- מיקום: {planter_name}, {location}
- השקיה אחרונה: {last_watered}
- טמפרטורה: {temperature_c}°C
- לחות קרקע: {soil_moisture_pct}%
- שעות אור: {sun_hours}
{notes_block}

נתח את התמונה/ות ועיין בהקשר למעלה. החזר JSON תקין בלבד (ללא תוכן אחר) בפורמט הבא:
{
  "status": "healthy|caution|stress|critical",
  "summary": "סיכום קצר במשפט אחד",
  "observations": ["תצפית 1", "תצפית 2"],
  "issues": ["בעיה 1"],
  "recommended_action": "פעולה אחת מומלצת",
  "uncertainty": "מה לא בטוח בהערכה זו (אם יש)",
  "confidence": 0.0-1.0,
  "follow_up_questions": [
    { "question": "...", "reason": "...", "options": ["...", "..."] }
  ]
}
```

`{notes_block}` is only included when `request.notes` is non-empty.
`{last_watered}` / metrics fields show "לא ידוע" when null.

---

## ClaudeAdapter implementation

**File:** `backend/app/llm/claude.py`

- Use `anthropic` Python SDK (`pip install anthropic`)
- Model: `claude-sonnet-4-6` (configurable via `default_model`)
- Send images as base64 `image` content blocks in the user message
- Same system prompt as Ollama (shared prompt builder function in a new `backend/app/llm/prompt.py`)
- Same JSON parsing logic (shared parser in `prompt.py`)

---

## GeminiAdapter implementation

**File:** `backend/app/llm/gemini.py`

- Use `google-generativeai` Python SDK
- Model: `gemma-3-27b-it` or `gemini-2.0-flash` (configurable, default to `gemma-3-27b-it` for open model)
- Same shared prompt builder and JSON parser from `prompt.py`
- Images passed as inline base64 Parts

---

## Shared prompt module

**File:** `backend/app/llm/prompt.py`

Two functions:
1. `build_system_prompt(request: AnalysisRequest) -> str` — builds the Hebrew system prompt with interpolated plant context
2. `parse_analysis_response(raw: str, provider: str) -> AnalysisResult` — parses JSON from model response, handles fallback extraction, returns `AnalysisResult`

Both `OllamaAdapter`, `ClaudeAdapter`, and `GeminiAdapter` import from here.

---

## Factory update

**File:** `backend/app/llm/factory.py`

Add `"ollama"` as a recognized provider:
```python
if selected == "ollama":
    return OllamaAdapter()
```

Default provider in `config.py` changes from `"claude"` to `"ollama"`.

---

## Error handling

| Scenario | Behavior |
|---|---|
| Ollama not running | `httpx.ConnectError` → raise `RuntimeError("Ollama is not running at {url}")` |
| Model not pulled | HTTP 404 from Ollama → raise `RuntimeError("Model {model} not found. Run: ollama pull {model}")` |
| JSON parse failure | Return `AnalysisResult(status="error", raw_response=raw_text)` — never crash the Celery task |
| Image fetch failure | Skip that image URL, log warning, continue with remaining images |

---

## Dependencies

All required packages are already in `backend/requirements.txt`:
- `httpx==0.27.2` — Ollama HTTP calls
- `anthropic==0.34.2` — Claude adapter
- `google-generativeai==0.8.2` — Gemini/Gemma adapter

No new dependencies needed.

---

## Out of scope

- Async adapters (Celery task is sync; keep it that way)
- RAG / vector store / paper ingestion (future iteration)
- Streaming responses
- OpenAI adapter implementation (stub stays as-is for now)
- Any frontend changes
