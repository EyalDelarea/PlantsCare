from __future__ import annotations

from app.config import settings
from app.llm.base import LLMAdapter
from app.llm.registry import create_adapter

# Import all adapters to trigger @register_provider side effects
import app.llm.claude  # noqa: F401
import app.llm.gemini  # noqa: F401
import app.llm.ollama  # noqa: F401
import app.llm.openai  # noqa: F401


def create_llm_adapter(provider: str | None = None) -> LLMAdapter:
    return create_adapter(provider or settings.llm_provider)
