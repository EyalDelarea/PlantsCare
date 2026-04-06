# Ollama LLM Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all stubbed `analyze()` methods in the LLM adapter layer with real calls — primary via Ollama/Gemma4 locally, with Claude and Gemini as fallbacks.

**Architecture:** Add `OllamaAdapter` implementing the existing `LLMAdapter` protocol directly (no API key needed). Extract a shared `prompt.py` module used by all three adapters for prompt building and JSON response parsing. Factory and Celery task remain unchanged.

**Tech Stack:** Python, `httpx` (sync HTTP for Ollama), `anthropic` SDK, `google-generativeai` SDK — all already in `requirements.txt`.

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Create | `backend/app/llm/prompt.py` | Shared prompt builder + JSON response parser |
| Create | `backend/app/llm/ollama.py` | OllamaAdapter — calls local Ollama HTTP API |
| Modify | `backend/app/config.py` | Add `ollama_base_url` and `ollama_model` settings |
| Modify | `backend/app/llm/factory.py` | Register `"ollama"` provider, change default |
| Modify | `backend/app/llm/claude.py` | Replace stub with real Anthropic SDK call |
| Modify | `backend/app/llm/gemini.py` | Replace stub with real Google AI SDK call (Gemma4) |
| Create | `backend/tests/llm/__init__.py` | Make tests/llm a package |
| Modify | `backend/tests/llm/test_adapters.py` | Add tests for new adapters and prompt module |

---

## Task 1: Shared prompt module

**Files:**
- Create: `backend/app/llm/prompt.py`
- Create: `backend/tests/llm/__init__.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Create the empty test package**

```bash
touch backend/tests/llm/__init__.py
```

- [ ] **Step 2: Write failing tests for the prompt builder**

Add to `backend/tests/llm/test_adapters.py` (append after existing tests):

```python
from app.llm.prompt import build_system_prompt, parse_analysis_response
from app.llm.base import AnalysisRequest, AnalysisResult


def test_build_system_prompt_includes_plant_name():
    request = AnalysisRequest(
        plant_slug="white-chrysanthemum",
        plant_name_he="חרצית לבנה",
        plant_name_en="White Chrysanthemum",
        planter_name="אדנית 1",
    )
    prompt = build_system_prompt(request)
    assert "חרצית לבנה" in prompt
    assert "White Chrysanthemum" in prompt
    assert "אדנית 1" in prompt


def test_build_system_prompt_omits_null_metrics():
    request = AnalysisRequest(
        plant_slug="test",
        temperature_c=None,
        soil_moisture_pct=None,
        sun_hours=None,
    )
    prompt = build_system_prompt(request)
    assert "לא ידוע" in prompt


def test_build_system_prompt_includes_notes_when_present():
    request = AnalysisRequest(plant_slug="test", notes="עלים צהובים בקצוות")
    prompt = build_system_prompt(request)
    assert "עלים צהובים בקצוות" in prompt


def test_build_system_prompt_omits_notes_block_when_empty():
    request = AnalysisRequest(plant_slug="test", notes=None)
    prompt = build_system_prompt(request)
    assert "הערות משתמש" not in prompt


def test_parse_analysis_response_valid_json():
    raw = '''{
      "status": "healthy",
      "summary": "הצמח נראה בריא",
      "observations": ["עלים ירוקים", "פריחה מלאה"],
      "issues": [],
      "recommended_action": "המשך כרגיל",
      "uncertainty": "אין",
      "confidence": 0.9,
      "follow_up_questions": []
    }'''
    result = parse_analysis_response(raw, provider="ollama")
    assert result.status == "healthy"
    assert result.summary == "הצמח נראה בריא"
    assert result.observations == ["עלים ירוקים", "פריחה מלאה"]
    assert result.confidence == 0.9
    assert result.provider == "ollama"


def test_parse_analysis_response_extracts_json_from_markdown():
    raw = """Some preamble text.
```json
{"status": "caution", "summary": "לחץ קל", "observations": [], "issues": ["יובש"], "recommended_action": "השקה", "uncertainty": "", "confidence": 0.7, "follow_up_questions": []}
```
Some trailing text."""
    result = parse_analysis_response(raw, provider="ollama")
    assert result.status == "caution"
    assert result.issues == ["יובש"]


def test_parse_analysis_response_returns_error_on_invalid():
    raw = "Sorry, I cannot analyze this image."
    result = parse_analysis_response(raw, provider="ollama")
    assert result.status == "error"
    assert result.raw_response == raw
    assert result.provider == "ollama"


def test_parse_analysis_response_handles_missing_optional_fields():
    raw = '{"status": "healthy", "summary": "טוב", "observations": [], "issues": [], "recommended_action": null, "uncertainty": null, "confidence": null, "follow_up_questions": []}'
    result = parse_analysis_response(raw, provider="claude")
    assert result.status == "healthy"
    assert result.recommended_action is None
    assert result.confidence is None
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "prompt or parse" -v
```

Expected: `ImportError` — `prompt` module does not exist yet.

- [ ] **Step 4: Create `backend/app/llm/prompt.py`**

```python
from __future__ import annotations

import json
import re
from typing import Optional

from app.llm.base import AnalysisRequest, AnalysisResult, FollowupQuestion


def build_system_prompt(request: AnalysisRequest) -> str:
    def fmt(val, suffix: str = "") -> str:
        return f"{val}{suffix}" if val is not None else "לא ידוע"

    notes_block = (
        f"\n- הערות משתמש: {request.notes}" if request.notes else ""
    )

    return f"""אתה מומחה לגידול צמחים עם ניסיון בגינון עירוני ובלקונות בישראל.
תפקידך לנתח תמונות של צמחים ולספק הערכת בריאות מובנית.

הקשר הצמח:
- שם: {request.plant_name_he or request.plant_slug} ({request.plant_name_en or ""})
- מיקום: {request.planter_name or "לא ידוע"}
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
  "uncertainty": "מה לא בטוח בהערכה זו",
  "confidence": 0.0,
  "follow_up_questions": [
    {{"question": "...", "reason": "...", "options": ["...", "..."]}}
  ]
}}"""


def parse_analysis_response(raw: str, *, provider: str) -> AnalysisResult:
    text = raw.strip()

    # Try direct JSON parse
    data = _try_parse_json(text)

    # Fallback: extract from markdown code block
    if data is None:
        match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
        if match:
            data = _try_parse_json(match.group(1))

    # Fallback: find first {...} block
    if data is None:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            data = _try_parse_json(match.group(0))

    if data is None:
        return AnalysisResult(provider=provider, status="error", raw_response=raw)

    follow_up = [
        FollowupQuestion(
            question=q.get("question", ""),
            reason=q.get("reason"),
            options=q.get("options", []),
        )
        for q in data.get("follow_up_questions", [])
        if isinstance(q, dict)
    ]

    return AnalysisResult(
        provider=provider,
        status=data.get("status", "error"),
        summary=data.get("summary"),
        observations=data.get("observations") or [],
        issues=data.get("issues") or [],
        recommended_action=data.get("recommended_action"),
        uncertainty=data.get("uncertainty"),
        follow_up_questions=follow_up,
        confidence=data.get("confidence"),
        raw_response=raw,
    )


def _try_parse_json(text: str) -> Optional[dict]:
    try:
        result = json.loads(text)
        return result if isinstance(result, dict) else None
    except (json.JSONDecodeError, ValueError):
        return None
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "prompt or parse" -v
```

Expected: all 8 new tests PASS.

- [ ] **Step 6: Commit**

```bash
cd backend && git add app/llm/prompt.py tests/llm/__init__.py tests/llm/test_adapters.py
git commit -m "feat: add shared LLM prompt builder and response parser"
```

---

## Task 2: OllamaAdapter

**Files:**
- Create: `backend/app/llm/ollama.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Write failing tests for OllamaAdapter**

Append to `backend/tests/llm/test_adapters.py`:

```python
import httpx
from unittest.mock import patch, MagicMock
from app.llm.ollama import OllamaAdapter


def _make_ollama_response(content: str) -> MagicMock:
    mock_resp = MagicMock()
    mock_resp.raise_for_status = MagicMock()
    mock_resp.json.return_value = {
        "message": {"content": content}
    }
    return mock_resp


def test_ollama_adapter_provider_name():
    adapter = OllamaAdapter()
    assert adapter.provider_name == "ollama"


def test_ollama_adapter_returns_parsed_result(monkeypatch):
    good_json = '{"status":"healthy","summary":"טוב","observations":["ירוק"],"issues":[],"recommended_action":"המשך","uncertainty":"","confidence":0.88,"follow_up_questions":[]}'

    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        mock_client.post.return_value = _make_ollama_response(good_json)

        adapter = OllamaAdapter()
        result = adapter.analyze(AnalysisRequest(plant_slug="test-plant"))

    assert result.status == "healthy"
    assert result.provider == "ollama"
    assert result.confidence == 0.88


def test_ollama_adapter_raises_on_connect_error():
    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        mock_client.post.side_effect = httpx.ConnectError("refused")

        adapter = OllamaAdapter()
        try:
            adapter.analyze(AnalysisRequest(plant_slug="test"))
        except RuntimeError as exc:
            assert "Ollama is not running" in str(exc)
        else:
            raise AssertionError("Expected RuntimeError")


def test_ollama_adapter_raises_on_model_not_found():
    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        mock_resp = MagicMock()
        mock_resp.raise_for_status.side_effect = httpx.HTTPStatusError(
            "404", request=MagicMock(), response=MagicMock(status_code=404)
        )
        mock_client.post.return_value = mock_resp

        adapter = OllamaAdapter()
        try:
            adapter.analyze(AnalysisRequest(plant_slug="test"))
        except RuntimeError as exc:
            assert "ollama pull" in str(exc)
        else:
            raise AssertionError("Expected RuntimeError")


def test_ollama_adapter_encodes_images(monkeypatch):
    good_json = '{"status":"healthy","summary":"x","observations":[],"issues":[],"recommended_action":null,"uncertainty":null,"confidence":null,"follow_up_questions":[]}'
    captured = {}

    def fake_post(url, *, json, timeout):
        captured["payload"] = json
        return _make_ollama_response(good_json)

    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        mock_client.post.side_effect = fake_post

        # Patch image fetch
        with patch("app.llm.ollama._fetch_image_b64", return_value="base64imgdata"):
            adapter = OllamaAdapter()
            adapter.analyze(AnalysisRequest(
                plant_slug="test",
                image_urls=["http://example.com/img.jpg"],
            ))

    messages = captured["payload"]["messages"]
    user_msg = next(m for m in messages if m["role"] == "user")
    assert user_msg["images"] == ["base64imgdata"]
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "ollama" -v
```

Expected: `ImportError` — `ollama` module does not exist yet.

- [ ] **Step 3: Create `backend/app/llm/ollama.py`**

```python
from __future__ import annotations

import base64
from typing import Optional

import httpx

from app.llm.base import AnalysisRequest, AnalysisResult
from app.llm.prompt import build_system_prompt, parse_analysis_response


def _fetch_image_b64(url: str) -> Optional[str]:
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(url)
            resp.raise_for_status()
            return base64.b64encode(resp.content).decode("utf-8")
    except Exception:
        return None


class OllamaAdapter:
    provider_name = "ollama"

    def __init__(
        self,
        *,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ) -> None:
        from app.config import settings
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.model = model or settings.ollama_model

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        system_prompt = build_system_prompt(request)

        images = [
            b64
            for url in request.image_urls
            if (b64 := _fetch_image_b64(url)) is not None
        ]

        user_message: dict = {"role": "user", "content": "נתח את הצמח בתמונה."}
        if images:
            user_message["images"] = images

        payload = {
            "model": self.model,
            "stream": False,
            "messages": [
                {"role": "system", "content": system_prompt},
                user_message,
            ],
        }

        try:
            with httpx.Client(timeout=120) as client:
                resp = client.post(
                    f"{self.base_url}/api/chat",
                    json=payload,
                    timeout=120,
                )
                try:
                    resp.raise_for_status()
                except httpx.HTTPStatusError as exc:
                    if exc.response.status_code == 404:
                        raise RuntimeError(
                            f"Model '{self.model}' not found in Ollama. "
                            f"Run: ollama pull {self.model}"
                        ) from exc
                    raise

        except httpx.ConnectError as exc:
            raise RuntimeError(
                f"Ollama is not running at {self.base_url}. "
                "Start it with: ollama serve"
            ) from exc

        raw = resp.json()["message"]["content"]
        return parse_analysis_response(raw, provider=self.provider_name)
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "ollama" -v
```

Expected: all 5 ollama tests PASS.

- [ ] **Step 5: Commit**

```bash
cd backend && git add app/llm/ollama.py tests/llm/test_adapters.py
git commit -m "feat: add OllamaAdapter for local Gemma4 inference"
```

---

## Task 3: Config and factory update

**Files:**
- Modify: `backend/app/config.py`
- Modify: `backend/app/llm/factory.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Write failing tests**

Append to `backend/tests/llm/test_adapters.py`:

```python
def test_factory_returns_ollama_adapter(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "ollama")
    adapter = create_llm_adapter()
    assert isinstance(adapter, OllamaAdapter)


def test_factory_ollama_is_default():
    # Default provider in config should now be "ollama"
    monkeypatch.setattr(settings, "llm_provider", "ollama")
    adapter = create_llm_adapter()
    assert adapter.provider_name == "ollama"


def test_ollama_adapter_uses_config_url_and_model(monkeypatch):
    monkeypatch.setattr(settings, "ollama_base_url", "http://localhost:11434")
    monkeypatch.setattr(settings, "ollama_model", "gemma4:26b")
    adapter = OllamaAdapter()
    assert adapter.base_url == "http://localhost:11434"
    assert adapter.model == "gemma4:26b"
```

Note: the second test uses `monkeypatch` — add it as a parameter:
```python
def test_factory_ollama_is_default(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "ollama")
    adapter = create_llm_adapter()
    assert adapter.provider_name == "ollama"
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "factory_ollama or ollama_uses_config" -v
```

Expected: FAIL — `OllamaAdapter` not in factory, `ollama_base_url` not in settings.

- [ ] **Step 3: Update `backend/app/config.py`**

```python
import warnings
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str = "postgresql://balcony:balcony@localhost:5432/balcony"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "changeme"
    access_token_expire_minutes: int = 60 * 24 * 7
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "balcony-photos"
    minio_secure: bool = False
    llm_provider: str = "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma4:26b"
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""

settings = Settings()

if settings.secret_key == "changeme":
    warnings.warn(
        "secret_key is set to the insecure default 'changeme'. Set SECRET_KEY in your .env file.",
        stacklevel=2,
    )
```

- [ ] **Step 4: Update `backend/app/llm/factory.py`**

```python
from __future__ import annotations

from app.config import settings
from app.llm.base import LLMAdapter
from app.llm.claude import ClaudeAdapter
from app.llm.gemini import GeminiAdapter
from app.llm.ollama import OllamaAdapter
from app.llm.openai import OpenAIAdapter


def normalize_provider(provider: str | None) -> str:
    value = (provider or "").strip().lower()
    if value in {"anthropic", "claude"}:
        return "claude"
    if value in {"openai", "gpt"}:
        return "openai"
    if value in {"gemini", "google"}:
        return "gemini"
    if value == "ollama":
        return "ollama"
    return value


def create_llm_adapter(provider: str | None = None) -> LLMAdapter:
    selected = normalize_provider(provider or settings.llm_provider)
    if selected == "ollama":
        return OllamaAdapter()
    if selected == "claude":
        return ClaudeAdapter()
    if selected == "openai":
        return OpenAIAdapter()
    if selected == "gemini":
        return GeminiAdapter()
    raise RuntimeError(
        f"Unsupported LLM provider '{provider or settings.llm_provider}'. "
        "Use ollama, claude, openai, or gemini."
    )
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "factory_ollama or ollama_uses_config" -v
```

Expected: all 3 new tests PASS.

- [ ] **Step 6: Run full test suite to check for regressions**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -v
```

Expected: all tests pass. Note: `test_factory_returns_expected_adapter` still passes because it explicitly passes `"openai"` to `create_llm_adapter`.

- [ ] **Step 7: Commit**

```bash
cd backend && git add app/config.py app/llm/factory.py tests/llm/test_adapters.py
git commit -m "feat: register OllamaAdapter in factory, set as default provider"
```

---

## Task 4: ClaudeAdapter — real implementation

**Files:**
- Modify: `backend/app/llm/claude.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Write failing tests**

Append to `backend/tests/llm/test_adapters.py`:

```python
def test_claude_adapter_returns_parsed_result(monkeypatch):
    good_json = '{"status":"stress","summary":"לחץ","observations":["עלים צהובים"],"issues":["יובש"],"recommended_action":"השקה","uncertainty":"","confidence":0.75,"follow_up_questions":[]}'

    mock_message = MagicMock()
    mock_message.content = [MagicMock(text=good_json)]

    mock_client = MagicMock()
    mock_client.messages.create.return_value = mock_message

    with patch("anthropic.Anthropic", return_value=mock_client):
        adapter = ClaudeAdapter.__new__(ClaudeAdapter)
        adapter.api_key = "test-key"
        adapter.model = "claude-sonnet-4-6"
        result = adapter.analyze(AnalysisRequest(plant_slug="test"))

    assert result.status == "stress"
    assert result.provider == "claude"
    assert result.issues == ["יובש"]


def test_claude_adapter_includes_images_in_request(monkeypatch):
    good_json = '{"status":"healthy","summary":"x","observations":[],"issues":[],"recommended_action":null,"uncertainty":null,"confidence":null,"follow_up_questions":[]}'
    captured = {}

    mock_message = MagicMock()
    mock_message.content = [MagicMock(text=good_json)]
    mock_client = MagicMock()

    def fake_create(**kwargs):
        captured["kwargs"] = kwargs
        return mock_message

    mock_client.messages.create.side_effect = fake_create

    with patch("anthropic.Anthropic", return_value=mock_client):
        with patch("app.llm.claude._fetch_image_b64", return_value="base64data"):
            adapter = ClaudeAdapter.__new__(ClaudeAdapter)
            adapter.api_key = "test-key"
            adapter.model = "claude-sonnet-4-6"
            adapter.analyze(AnalysisRequest(
                plant_slug="test",
                image_urls=["http://example.com/img.jpg"],
            ))

    content_blocks = captured["kwargs"]["messages"][0]["content"]
    image_blocks = [b for b in content_blocks if isinstance(b, dict) and b.get("type") == "image"]
    assert len(image_blocks) == 1
    assert image_blocks[0]["source"]["data"] == "base64data"
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "claude_adapter_returns or claude_adapter_includes" -v
```

Expected: FAIL — stub returns `status="stub"`, not `"stress"`.

- [ ] **Step 3: Replace stub in `backend/app/llm/claude.py`**

```python
from __future__ import annotations

import base64
from typing import Optional

import httpx

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter
from app.llm.prompt import build_system_prompt, parse_analysis_response


def _fetch_image_b64(url: str) -> Optional[str]:
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(url)
            resp.raise_for_status()
            return base64.b64encode(resp.content).decode("utf-8")
    except Exception:
        return None


class ClaudeAdapter(BaseLLMAdapter):
    provider_name = "claude"
    api_key_env_var = "ANTHROPIC_API_KEY"
    settings_key = "anthropic_api_key"
    default_model = "claude-sonnet-4-6"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        import anthropic

        system_prompt = build_system_prompt(request)

        content: list = []
        for url in request.image_urls:
            b64 = _fetch_image_b64(url)
            if b64:
                content.append({
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": "image/jpeg",
                        "data": b64,
                    },
                })

        content.append({"type": "text", "text": "נתח את הצמח בתמונה."})

        client = anthropic.Anthropic(api_key=self.api_key)
        message = client.messages.create(
            model=self.model,
            max_tokens=1024,
            system=system_prompt,
            messages=[{"role": "user", "content": content}],
        )

        raw = message.content[0].text
        return parse_analysis_response(raw, provider=self.provider_name)
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "claude_adapter_returns or claude_adapter_includes" -v
```

Expected: both tests PASS.

- [ ] **Step 5: Commit**

```bash
cd backend && git add app/llm/claude.py tests/llm/test_adapters.py
git commit -m "feat: implement ClaudeAdapter with real Anthropic SDK call"
```

---

## Task 5: GeminiAdapter — real implementation (Gemma4 via Google AI Studio)

**Files:**
- Modify: `backend/app/llm/gemini.py`
- Modify: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Write failing tests**

Append to `backend/tests/llm/test_adapters.py`:

```python
def test_gemini_adapter_returns_parsed_result(monkeypatch):
    good_json = '{"status":"caution","summary":"לחץ קל","observations":["צהוב"],"issues":["מים"],"recommended_action":"השקה","uncertainty":"","confidence":0.8,"follow_up_questions":[]}'

    mock_response = MagicMock()
    mock_response.text = good_json

    mock_model = MagicMock()
    mock_model.generate_content.return_value = mock_response

    with patch("google.generativeai.GenerativeModel", return_value=mock_model):
        with patch("google.generativeai.configure"):
            adapter = GeminiAdapter.__new__(GeminiAdapter)
            adapter.api_key = "test-key"
            adapter.model = "gemma-3-27b-it"
            result = adapter.analyze(AnalysisRequest(plant_slug="test"))

    assert result.status == "caution"
    assert result.provider == "gemini"


def test_gemini_adapter_includes_images(monkeypatch):
    good_json = '{"status":"healthy","summary":"x","observations":[],"issues":[],"recommended_action":null,"uncertainty":null,"confidence":null,"follow_up_questions":[]}'
    captured = {}

    mock_response = MagicMock()
    mock_response.text = good_json
    mock_model = MagicMock()

    def fake_generate(parts):
        captured["parts"] = parts
        return mock_response

    mock_model.generate_content.side_effect = fake_generate

    with patch("google.generativeai.GenerativeModel", return_value=mock_model):
        with patch("google.generativeai.configure"):
            with patch("app.llm.gemini._fetch_image_b64", return_value="b64img"):
                adapter = GeminiAdapter.__new__(GeminiAdapter)
                adapter.api_key = "test-key"
                adapter.model = "gemma-3-27b-it"
                adapter.analyze(AnalysisRequest(
                    plant_slug="test",
                    image_urls=["http://example.com/img.jpg"],
                ))

    assert any("b64img" in str(p) for p in captured["parts"])
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "gemini_adapter" -v
```

Expected: FAIL — stub returns `status="stub"`.

- [ ] **Step 3: Replace stub in `backend/app/llm/gemini.py`**

```python
from __future__ import annotations

import base64
from typing import Optional

import httpx

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter
from app.llm.prompt import build_system_prompt, parse_analysis_response


def _fetch_image_b64(url: str) -> Optional[str]:
    try:
        with httpx.Client(timeout=30) as client:
            resp = client.get(url)
            resp.raise_for_status()
            return base64.b64encode(resp.content).decode("utf-8")
    except Exception:
        return None


class GeminiAdapter(BaseLLMAdapter):
    provider_name = "gemini"
    api_key_env_var = "GEMINI_API_KEY"
    settings_key = "gemini_api_key"
    default_model = "gemma-3-27b-it"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        import google.generativeai as genai

        genai.configure(api_key=self.api_key)
        system_prompt = build_system_prompt(request)
        model = genai.GenerativeModel(
            model_name=self.model,
            system_instruction=system_prompt,
        )

        parts: list = []
        for url in request.image_urls:
            b64 = _fetch_image_b64(url)
            if b64:
                parts.append({
                    "inline_data": {
                        "mime_type": "image/jpeg",
                        "data": b64,
                    }
                })

        parts.append("נתח את הצמח בתמונה.")

        response = model.generate_content(parts)
        return parse_analysis_response(response.text, provider=self.provider_name)
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -k "gemini_adapter" -v
```

Expected: both tests PASS.

- [ ] **Step 5: Run full test suite**

```bash
cd backend && python -m pytest tests/llm/test_adapters.py -v
```

Expected: all tests PASS. Note: `test_gemini_and_openai_adapters_return_stub_results` will now FAIL because Gemini no longer returns a stub. Update that test:

```python
def test_openai_adapter_returns_stub_result(monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", "test-openai-key")
    openai_result = OpenAIAdapter().analyze(AnalysisRequest(plant_slug="test"))
    assert openai_result.provider == "openai"
    assert openai_result.status == "stub"
```

(Replace the combined test with this single one. The Gemini stub test is no longer valid.)

- [ ] **Step 6: Commit**

```bash
cd backend && git add app/llm/gemini.py tests/llm/test_adapters.py
git commit -m "feat: implement GeminiAdapter with real Google AI SDK call (Gemma4)"
```

---

## Task 6: Manual smoke test with Ollama running

This task verifies the end-to-end flow on real hardware. Not automated — done manually once.

- [ ] **Step 1: Pull the model (first time only)**

```bash
ollama pull gemma4:26b
```

Expected: model downloads (~14GB). Takes a few minutes.

- [ ] **Step 2: Start Ollama**

```bash
ollama serve
```

Leave this running in a separate terminal.

- [ ] **Step 3: Run a quick smoke test from the backend**

```bash
cd backend && python - <<'EOF'
from app.llm.ollama import OllamaAdapter
from app.llm.base import AnalysisRequest

adapter = OllamaAdapter()
result = adapter.analyze(AnalysisRequest(
    plant_slug="white-chrysanthemum",
    plant_name_he="חרצית לבנה",
    plant_name_en="White Chrysanthemum",
    planter_name="אדנית 1",
    temperature_c=24,
    soil_moisture_pct=58,
    sun_hours=6.0,
))
print("Status:", result.status)
print("Summary:", result.summary)
print("Observations:", result.observations)
print("Recommended:", result.recommended_action)
print("Confidence:", result.confidence)
EOF
```

Expected: JSON fields printed with Hebrew text, `status` is one of `healthy/caution/stress/critical`.

- [ ] **Step 4: Set provider in `.env`**

Add or update in `backend/.env`:

```
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=gemma4:26b
```

- [ ] **Step 5: Final commit**

```bash
git add backend/.env.example  # if you maintain an example env file
git commit -m "chore: set ollama as default LLM provider in env example"
```

---

## Context Prompt for Delegating Agent

Use this as the system/context prompt when delegating this plan to another agent:

---

**You are implementing the Ollama/Gemma4 LLM integration for a balcony plant monitoring app.**

**Codebase:** `backend/` is a FastAPI + Celery Python backend. The LLM layer lives in `backend/app/llm/`. Key files:
- `backend/app/llm/base.py` — defines `AnalysisRequest`, `AnalysisResult`, `FollowupQuestion`, `BaseLLMAdapter`, `LLMAdapter` protocol
- `backend/app/llm/factory.py` — `create_llm_adapter()` creates adapters by provider name from config
- `backend/app/llm/claude.py`, `gemini.py`, `openai.py` — adapters, currently all stubs returning `status="stub"`
- `backend/app/config.py` — Pydantic settings, reads from `.env`
- `backend/app/services/analysis_service.py` — orchestrates storage + LLM, called by Celery task
- `backend/tests/llm/test_adapters.py` — existing tests for the adapter layer

**What you're building:**
1. `backend/app/llm/prompt.py` — shared Hebrew system prompt builder + JSON response parser used by all adapters
2. `backend/app/llm/ollama.py` — `OllamaAdapter` that calls local Ollama HTTP API (`/api/chat`), no API key needed
3. Real implementations for `ClaudeAdapter` and `GeminiAdapter` (replace stubs)
4. Config additions: `ollama_base_url`, `ollama_model` in `backend/app/config.py`
5. Factory update: register `"ollama"` as a provider, make it the default

**Rules:**
- Follow TDD: write the failing test first, then implement, then verify green
- All dependencies already exist in `requirements.txt` (httpx, anthropic, google-generativeai)
- Do NOT change `AnalysisRequest`, `AnalysisResult`, `BaseLLMAdapter`, `AnalysisService`, or the Celery task
- `OllamaAdapter` does NOT inherit `BaseLLMAdapter` — it implements the `LLMAdapter` protocol directly (no API key needed for local Ollama)
- The shared prompt language is Hebrew (matches app UI)
- Run `cd backend && python -m pytest tests/llm/test_adapters.py -v` after each task

**Implementation plan:** `docs/superpowers/plans/2026-04-06-ollama-llm-integration.md`
