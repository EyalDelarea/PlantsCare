import pytest
from app.llm.registry import create_adapter
from app.llm.claude import ClaudeAdapter
from app.llm.gemini import GeminiAdapter
from app.llm.ollama import OllamaAdapter
from app.llm.openai import OpenAIAdapter


def test_all_four_providers_registered(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    for name, expected_cls in (
        ("ollama", OllamaAdapter),
        ("claude", ClaudeAdapter),
        ("openai", OpenAIAdapter),
        ("gemini", GeminiAdapter),
    ):
        adapter = create_adapter(name)
        assert isinstance(adapter, expected_cls)


def test_aliases_resolve_correctly(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    assert isinstance(create_adapter("anthropic"), ClaudeAdapter)
    assert isinstance(create_adapter("google"), GeminiAdapter)
    assert isinstance(create_adapter("gpt"), OpenAIAdapter)


def test_unknown_provider_raises_with_helpful_message():
    with pytest.raises(RuntimeError) as exc_info:
        create_adapter("does-not-exist")
    msg = str(exc_info.value)
    assert "Unknown LLM provider" in msg
    for known in ("ollama", "claude", "openai", "gemini"):
        assert known in msg
