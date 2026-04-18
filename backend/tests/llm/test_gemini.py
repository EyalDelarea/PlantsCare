from unittest.mock import MagicMock, patch

import pytest

from app.llm.base import AnalysisRequest, AnalysisResult
from app.llm.gemini import GeminiAdapter


@pytest.fixture()
def api_key(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")


def test_model_from_settings(monkeypatch, api_key):
    monkeypatch.setattr("app.llm.gemini.GeminiAdapter.settings_key", "gemini_model")
    from app.config import settings
    monkeypatch.setattr(settings, "gemini_model", "gemini-1.5-flash", raising=False)
    adapter = GeminiAdapter()
    assert adapter.model == "gemini-1.5-flash"


def test_model_explicit_override(api_key):
    adapter = GeminiAdapter(model="gemini-1.5-pro")
    assert adapter.model == "gemini-1.5-pro"


def test_default_model_is_gemini_2_flash(api_key):
    from app.config import settings
    assert settings.gemini_model == "gemini-2.0-flash"
    adapter = GeminiAdapter()
    assert adapter.model == "gemini-2.0-flash"


def test_analyze_calls_generate_content(monkeypatch, api_key):
    fake_response = MagicMock()
    fake_response.text = '{"summary": "Plant looks healthy", "status": "done"}'

    fake_model_instance = MagicMock()
    fake_model_instance.generate_content.return_value = fake_response

    fake_genai = MagicMock()
    fake_genai.GenerativeModel.return_value = fake_model_instance

    fake_google = MagicMock()
    fake_google.generativeai = fake_genai

    with patch.dict("sys.modules", {"google": fake_google, "google.generativeai": fake_genai}):
        adapter = GeminiAdapter()
        request = AnalysisRequest(
            plant_slug="test-plant",
            plant_name_he="צמח בדיקה",
            image_urls=[],
            prompt="נתח את הצמח",
        )
        result = adapter.analyze(request)

    fake_genai.configure.assert_called_once_with(api_key="test-gemini-key")
    fake_model_instance.generate_content.assert_called_once()
    assert isinstance(result, AnalysisResult)
    assert result.provider == "gemini"
