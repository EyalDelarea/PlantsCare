from __future__ import annotations

from app.config import settings
from app.llm.base import LLMAdapter
from app.llm.claude import ClaudeAdapter
from app.llm.gemini import GeminiAdapter
from app.llm.ollama import OllamaAdapter
from app.llm.openai import OpenAIAdapter


def normalize_provider(provider: str | None) -> str:
    value = (provider or "").strip().lower()
    if value == "ollama":
        return "ollama"
    if value in {"anthropic", "claude"}:
        return "claude"
    if value in {"openai", "gpt"}:
        return "openai"
    if value in {"gemini", "google"}:
        return "gemini"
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
