from __future__ import annotations

import sys
import types
from unittest.mock import MagicMock, patch

import httpx

from app.config import Settings, settings
from app.llm.base import AnalysisRequest, AnalysisResult
from app.llm.claude import ClaudeAdapter
from app.llm.factory import create_llm_adapter
from app.llm.registry import _REGISTRY
from app.llm.gemini import GeminiAdapter
from app.llm.openai import OpenAIAdapter
from app.llm.prompt import build_system_prompt, parse_analysis_response
from app.services.storage import StorageService
from app.tasks.celery_app import celery_app


def test_provider_aliases_in_registry():
    assert _REGISTRY.get("claude") is ClaudeAdapter
    assert _REGISTRY.get("anthropic") is ClaudeAdapter
    assert _REGISTRY.get("gpt") is OpenAIAdapter
    assert _REGISTRY.get("google") is GeminiAdapter


def test_factory_returns_expected_adapter(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "openai")
    monkeypatch.setattr(settings, "openai_api_key", "test-openai-key")

    adapter = create_llm_adapter()

    assert isinstance(adapter, OpenAIAdapter)


def test_missing_key_raises_clear_error(monkeypatch):
    monkeypatch.setattr(settings, "anthropic_api_key", "")

    try:
        ClaudeAdapter()
    except RuntimeError as exc:
        assert "ANTHROPIC_API_KEY" in str(exc)
    else:
        raise AssertionError("Expected ClaudeAdapter to require an API key")


def test_openai_adapter_returns_stub_result(monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", "test-openai-key")

    result = OpenAIAdapter().analyze(AnalysisRequest(plant_slug="test"))

    assert result.provider == "openai"
    assert result.status == "stub"


def test_storage_service_helpers(monkeypatch):
    monkeypatch.setattr(settings, "minio_endpoint", "localhost:9000")
    monkeypatch.setattr(settings, "minio_access_key", "minioadmin")
    monkeypatch.setattr(settings, "minio_secret_key", "minioadmin")
    monkeypatch.setattr(settings, "minio_bucket", "balcony-photos")
    monkeypatch.setattr(settings, "minio_secure", False)

    storage = StorageService(client=object())

    assert storage.build_thumbnail_key("photos/leaf.jpg") == "photos/leaf-thumb.jpg"
    assert storage.public_url("photos/leaf.jpg") == "http://localhost:9000/balcony-photos/photos/leaf.jpg"


def test_celery_app_imports():
    assert celery_app.main == "balcony"
    assert celery_app.conf.broker_url == settings.redis_url


def test_build_system_prompt_includes_plant_name():
    request = AnalysisRequest(
        plant_slug="white-chrysanthemum",
        plant_name_he="חרצית לבנה",
        plant_name_en="White Chrysanthemum",
        planter_name="Planter 1",
    )

    prompt = build_system_prompt(request)

    assert "White Chrysanthemum" in prompt
    assert "חרצית לבנה" in prompt
    assert "Planter 1" in prompt


def test_build_system_prompt_includes_care_profile_from_extra_context():
    request = AnalysisRequest(
        plant_slug="test",
        extra_context={
            "care_watering": "Keep moist",
            "care_heat": "Heat sensitive",
            "care_light": "Full sun",
            "recent_history": "2026-04-01: healthy",
            "last_watered": "2026-04-03",
        },
    )

    prompt = build_system_prompt(request)

    assert "Keep moist" in prompt
    assert "Heat sensitive" in prompt
    assert "2026-04-01: healthy" in prompt


def test_build_system_prompt_uses_no_history_placeholder():
    request = AnalysisRequest(plant_slug="test", extra_context={})

    prompt = build_system_prompt(request)

    assert "No history yet" in prompt


def test_build_system_prompt_includes_notes_when_present():
    request = AnalysisRequest(plant_slug="test", notes="Yellow edges")

    prompt = build_system_prompt(request)

    assert "Yellow edges" in prompt


def test_build_system_prompt_includes_plant_age_when_present():
    request = AnalysisRequest(
        plant_slug="test",
        extra_context={"planted_at": "2026-04-01", "plant_age": "5 days"},
    )

    prompt = build_system_prompt(request)

    assert "2026-04-01" in prompt
    assert "5 days" in prompt


def test_build_system_prompt_includes_log_event_tags():
    request = AnalysisRequest(
        plant_slug="test",
        extra_context={"log_event_tags": ["repotted", "treated for pests"]},
    )

    prompt = build_system_prompt(request)

    assert "repotted" in prompt
    assert "treated for pests" in prompt


def test_build_system_prompt_requests_hebrew_output():
    request = AnalysisRequest(plant_slug="test")

    prompt = build_system_prompt(request)

    assert "Hebrew" in prompt
    assert 'reason exactly to "request_better_photo"' in prompt


def test_build_system_prompt_includes_followup_answers_block():
    request = AnalysisRequest(
        plant_slug="test",
        extra_context={
            "followup_answers": [
                {"question": "האם המצע יבש?", "answer": "כן, יבש"},
                {"question": "האם זה חדש?", "answer": "כן"},
            ]
        },
    )

    prompt = build_system_prompt(request)

    assert "FOLLOW-UP ANSWERS FROM USER" in prompt
    assert "האם המצע יבש?" in prompt
    assert "כן, יבש" in prompt


def test_parse_analysis_response_valid_json():
    raw = """{
      "status": "healthy",
      "summary": "הצמח נראה בריא",
      "observations": ["עלים ירוקים", "פריחה מלאה"],
      "issues": [],
      "recommended_action": "המשך כרגיל",
      "uncertainty": "אין",
      "confidence": 0.9,
      "follow_up_questions": []
    }"""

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


def test_parse_analysis_response_allows_trailing_commas():
    raw = """```json
{
  "status": "healthy",
  "summary": "הצמח נראה בריא",
  "observations": [
    "עלים ירוקים",
  ],
  "issues": [],
  "recommended_action": "להמשיך כרגיל",
  "uncertainty": "אין",
  "confidence": 0.95,
  "follow_up_questions": [
    {
      "question": "האם הקרקע לחה?",
      "reason": "אימות השקיה",
      "options": ["כן", "לא"],
    },
  ],
}
```"""

    result = parse_analysis_response(raw, provider="ollama")

    assert result.status == "healthy"
    assert result.summary == "הצמח נראה בריא"
    assert result.observations == ["עלים ירוקים"]
    assert result.follow_up_questions[0].question == "האם הקרקע לחה?"


def test_parse_analysis_response_returns_error_on_invalid():
    raw = "Sorry, I cannot analyze this image."

    result = parse_analysis_response(raw, provider="ollama")

    assert result.status == "error"
    assert result.raw_response == raw
    assert result.provider == "ollama"


def test_parse_analysis_response_handles_missing_optional_fields():
    raw = (
        '{"status": "healthy", "summary": "טוב", "observations": [], "issues": [], '
        '"recommended_action": null, "uncertainty": null, "confidence": null, '
        '"follow_up_questions": []}'
    )

    result = parse_analysis_response(raw, provider="claude")

    assert result.status == "healthy"
    assert result.recommended_action is None
    assert result.confidence is None


def _make_ollama_response(content: str) -> MagicMock:
    response = MagicMock()
    response.raise_for_status = MagicMock()
    response.json.return_value = {"message": {"content": content}}
    return response


def test_ollama_adapter_provider_name():
    from app.llm.ollama import OllamaAdapter

    adapter = OllamaAdapter()

    assert adapter.provider_name == "ollama"


def test_ollama_adapter_returns_parsed_result():
    from app.llm.ollama import OllamaAdapter

    good_json = (
        '{"status":"healthy","summary":"טוב","observations":["ירוק"],"issues":[],'
        '"recommended_action":"המשך","uncertainty":"","confidence":0.88,'
        '"follow_up_questions":[]}'
    )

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
    from app.llm.ollama import OllamaAdapter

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
    from app.llm.ollama import OllamaAdapter

    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        response = MagicMock(status_code=404)
        mock_response = MagicMock()
        mock_response.raise_for_status.side_effect = httpx.HTTPStatusError(
            "404",
            request=MagicMock(),
            response=response,
        )
        mock_client.post.return_value = mock_response

        adapter = OllamaAdapter()
        try:
            adapter.analyze(AnalysisRequest(plant_slug="test"))
        except RuntimeError as exc:
            assert "ollama pull" in str(exc)
        else:
            raise AssertionError("Expected RuntimeError")


def test_ollama_adapter_encodes_images():
    from app.llm.ollama import OllamaAdapter

    good_json = (
        '{"status":"healthy","summary":"x","observations":[],"issues":[],'
        '"recommended_action":null,"uncertainty":null,"confidence":null,'
        '"follow_up_questions":[]}'
    )
    captured: dict[str, dict] = {}

    def fake_post(url: str, *, json: dict, timeout: int) -> MagicMock:
        captured["payload"] = json
        return _make_ollama_response(good_json)

    with patch("httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client_cls.return_value.__enter__.return_value = mock_client
        mock_client.post.side_effect = fake_post

        with patch("app.llm.ollama._fetch_image_b64", return_value="base64imgdata"):
            adapter = OllamaAdapter()
            adapter.analyze(
                AnalysisRequest(
                    plant_slug="test",
                    image_urls=["http://example.com/img.jpg"],
                )
            )

    messages = captured["payload"]["messages"]
    user_message = next(message for message in messages if message["role"] == "user")
    assert user_message["images"] == ["base64imgdata"]


def test_factory_returns_ollama_adapter(monkeypatch):
    from app.llm.ollama import OllamaAdapter

    monkeypatch.setattr(settings, "llm_provider", "ollama")

    adapter = create_llm_adapter()

    assert isinstance(adapter, OllamaAdapter)


def test_factory_ollama_is_default():
    assert Settings.model_fields["llm_provider"].default == "ollama"


def test_ollama_adapter_uses_config_url_and_model(monkeypatch):
    from app.llm.ollama import OllamaAdapter

    monkeypatch.setattr(settings, "ollama_base_url", "http://localhost:11434")
    monkeypatch.setattr(settings, "ollama_model", "gemma4:26b")

    adapter = OllamaAdapter()

    assert adapter.base_url == "http://localhost:11434"
    assert adapter.model == "gemma4:26b"


def test_claude_adapter_returns_parsed_result():
    good_json = (
        '{"status":"stress","summary":"לחץ","observations":["עלים צהובים"],'
        '"issues":["יובש"],"recommended_action":"השקה","uncertainty":"",'
        '"confidence":0.75,"follow_up_questions":[]}'
    )

    mock_message = MagicMock()
    mock_message.content = [MagicMock(text=good_json)]

    mock_client = MagicMock()
    mock_client.messages.create.return_value = mock_message

    fake_anthropic = types.SimpleNamespace(Anthropic=MagicMock(return_value=mock_client))

    with patch.dict(sys.modules, {"anthropic": fake_anthropic}):
        adapter = ClaudeAdapter.__new__(ClaudeAdapter)
        adapter.api_key = "test-key"
        adapter.model = "claude-sonnet-4-6"
        result = adapter.analyze(AnalysisRequest(plant_slug="test"))

    assert result.status == "stress"
    assert result.provider == "claude"
    assert result.issues == ["יובש"]


def test_claude_adapter_includes_images_in_request():
    good_json = (
        '{"status":"healthy","summary":"x","observations":[],"issues":[],'
        '"recommended_action":null,"uncertainty":null,"confidence":null,'
        '"follow_up_questions":[]}'
    )
    captured: dict[str, object] = {}

    mock_message = MagicMock()
    mock_message.content = [MagicMock(text=good_json)]
    mock_client = MagicMock()

    def fake_create(**kwargs: object) -> MagicMock:
        captured["kwargs"] = kwargs
        return mock_message

    mock_client.messages.create.side_effect = fake_create

    fake_anthropic = types.SimpleNamespace(Anthropic=MagicMock(return_value=mock_client))

    with patch.dict(sys.modules, {"anthropic": fake_anthropic}):
        with patch("app.llm.claude._fetch_image_b64", return_value="base64data"):
            adapter = ClaudeAdapter.__new__(ClaudeAdapter)
            adapter.api_key = "test-key"
            adapter.model = "claude-sonnet-4-6"
            adapter.analyze(
                AnalysisRequest(
                    plant_slug="test",
                    image_urls=["http://example.com/img.jpg"],
                )
            )

    content_blocks = captured["kwargs"]["messages"][0]["content"]
    image_blocks = [
        block for block in content_blocks if isinstance(block, dict) and block.get("type") == "image"
    ]
    assert len(image_blocks) == 1
    assert image_blocks[0]["source"]["data"] == "base64data"


def test_gemini_adapter_returns_parsed_result():
    good_json = (
        '{"status":"healthy","summary":"טוב","observations":["עלים יציבים"],'
        '"issues":[],"recommended_action":"המשך","uncertainty":"",'
        '"confidence":0.82,"follow_up_questions":[]}'
    )
    captured: dict[str, object] = {}

    mock_response = MagicMock(text=good_json)
    mock_model = MagicMock()

    def fake_generate(parts: list[object]) -> MagicMock:
        captured["parts"] = parts
        return mock_response

    mock_model.generate_content.side_effect = fake_generate
    fake_genai = types.SimpleNamespace(
        GenerativeModel=MagicMock(return_value=mock_model),
        configure=MagicMock(),
    )
    fake_google = types.SimpleNamespace(generativeai=fake_genai)

    with patch.dict(
        sys.modules,
        {
            "google": fake_google,
            "google.generativeai": fake_genai,
        },
    ):
        adapter = GeminiAdapter.__new__(GeminiAdapter)
        adapter.api_key = "test-key"
        adapter.model = "gemma-3-27b-it"
        result = adapter.analyze(AnalysisRequest(plant_slug="test"))

    assert result.status == "healthy"
    assert result.provider == "gemini"
    assert result.confidence == 0.82
    assert captured["parts"][-1] == "נתח את הצמח בתמונה."


def test_gemini_adapter_includes_images_in_request():
    good_json = (
        '{"status":"healthy","summary":"x","observations":[],"issues":[],'
        '"recommended_action":null,"uncertainty":null,"confidence":null,'
        '"follow_up_questions":[]}'
    )
    captured: dict[str, object] = {}

    mock_response = MagicMock(text=good_json)
    mock_model = MagicMock()

    def fake_generate(parts: list[object]) -> MagicMock:
        captured["parts"] = parts
        return mock_response

    mock_model.generate_content.side_effect = fake_generate
    fake_genai = types.SimpleNamespace(
        GenerativeModel=MagicMock(return_value=mock_model),
        configure=MagicMock(),
    )
    fake_google = types.SimpleNamespace(generativeai=fake_genai)

    with patch.dict(
        sys.modules,
        {
            "google": fake_google,
            "google.generativeai": fake_genai,
        },
    ):
        with patch("app.llm.gemini._fetch_image_b64", return_value="b64img"):
            adapter = GeminiAdapter.__new__(GeminiAdapter)
            adapter.api_key = "test-key"
            adapter.model = "gemma-3-27b-it"
            adapter.analyze(
                AnalysisRequest(
                    plant_slug="test",
                    image_urls=["http://example.com/img.jpg"],
                )
            )

    assert any("b64img" in str(part) for part in captured["parts"])
