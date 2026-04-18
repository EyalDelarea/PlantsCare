from __future__ import annotations
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.llm.base import BaseLLMAdapter

_REGISTRY: "dict[str, type[BaseLLMAdapter]]" = {}


def register_provider(*names: str):
    """Class decorator. @register_provider("gemini", "google") registers both aliases."""
    def decorator(cls):
        for name in names:
            _REGISTRY[name.lower()] = cls
        return cls
    return decorator


def create_adapter(provider: str):
    key = provider.strip().lower()
    cls = _REGISTRY.get(key)
    if cls is None:
        available = ", ".join(sorted(_REGISTRY))
        raise RuntimeError(
            f"Unknown LLM provider '{provider}'. Available: {available}"
        )
    return cls()
