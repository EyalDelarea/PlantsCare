import pytest
from app.llm.registry import _REGISTRY, create_adapter
from app.llm.claude import ClaudeAdapter
from app.llm.gemini import GeminiAdapter
from app.llm.ollama import OllamaAdapter
from app.llm.openai import OpenAIAdapter


def test_all_four_providers_registered():
    for name in ("ollama", "claude", "openai", "gemini"):
        assert name in _REGISTRY, f"Provider '{name}' not registered"


def test_aliases_resolve_correctly():
    assert _REGISTRY.get("anthropic") is ClaudeAdapter
    assert _REGISTRY.get("google") is GeminiAdapter
    assert _REGISTRY.get("gpt") is OpenAIAdapter


def test_unknown_provider_raises_with_helpful_message():
    with pytest.raises(RuntimeError, match="Unknown LLM provider"):
        create_adapter("does-not-exist")


def test_error_lists_available_providers():
    with pytest.raises(RuntimeError, match="ollama"):
        create_adapter("does-not-exist")
