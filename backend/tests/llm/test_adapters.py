from __future__ import annotations

from app.config import settings
from app.llm.base import AnalysisRequest
from app.llm.claude import ClaudeAdapter
from app.llm.factory import create_llm_adapter, normalize_provider
from app.llm.gemini import GeminiAdapter
from app.llm.openai import OpenAIAdapter
from app.services.storage import StorageService
from app.tasks.celery_app import celery_app


def test_normalize_provider_aliases():
    assert normalize_provider("Claude") == "claude"
    assert normalize_provider("anthropic") == "claude"
    assert normalize_provider("gpt") == "openai"
    assert normalize_provider("google") == "gemini"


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


def test_gemini_and_openai_adapters_return_stub_results(monkeypatch):
    monkeypatch.setattr(settings, "openai_api_key", "test-openai-key")
    monkeypatch.setattr(settings, "gemini_api_key", "test-gemini-key")

    openai_result = OpenAIAdapter().analyze(AnalysisRequest(plant_slug="test"))
    gemini_result = GeminiAdapter().analyze(AnalysisRequest(plant_slug="test"))

    assert openai_result.provider == "openai"
    assert gemini_result.provider == "gemini"
    assert openai_result.status == "stub"
    assert gemini_result.status == "stub"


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
