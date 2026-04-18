from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Optional, Protocol, runtime_checkable


@dataclass(slots=True)
class WeatherContext:
    location: str
    temp_c: float
    humidity_pct: int
    description: str
    season: str


@dataclass(slots=True)
class FollowupQuestion:
    question: str
    reason: Optional[str] = None
    options: list[str] = field(default_factory=list)


@dataclass(slots=True)
class AnalysisRequest:
    plant_slug: str
    plant_name_he: Optional[str] = None
    plant_name_en: Optional[str] = None
    planter_name: Optional[str] = None
    image_urls: list[str] = field(default_factory=list)
    notes: Optional[str] = None
    prompt: Optional[str] = None
    temperature_c: Optional[int] = None
    soil_moisture_pct: Optional[int] = None
    sun_hours: Optional[float] = None
    extra_context: dict[str, Any] = field(default_factory=dict)
    weather: Optional[WeatherContext] = None


@dataclass(slots=True)
class AnalysisResult:
    provider: str
    status: str = "stub"
    summary: Optional[str] = None
    observations: list[str] = field(default_factory=list)
    issues: list[str] = field(default_factory=list)
    recommended_action: Optional[str] = None
    uncertainty: Optional[str] = None
    follow_up_questions: list[FollowupQuestion] = field(default_factory=list)
    confidence: Optional[float] = None
    raw_response: Optional[str] = None
    observed_changes: Optional[str] = None


@runtime_checkable
class LLMAdapter(Protocol):
    provider_name: str

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        ...


class BaseLLMAdapter(ABC):
    provider_name = ""
    api_key_env_var = ""
    settings_key = ""
    default_model = ""

    def __init__(self, *, api_key: Optional[str] = None, model: Optional[str] = None) -> None:
        self.api_key = self._resolve_api_key(api_key)
        self.model = model or self.default_model

    def _resolve_api_key(self, explicit_api_key: Optional[str]) -> str:
        if explicit_api_key:
            return explicit_api_key

        if self.api_key_env_var:
            from os import getenv

            env_value = getenv(self.api_key_env_var)
            if env_value:
                return env_value

        if self.settings_key:
            from app.config import settings

            config_value = getattr(settings, self.settings_key, "")
            if config_value:
                return config_value

        env_hint = f" or {self.api_key_env_var}" if self.api_key_env_var else ""
        raise RuntimeError(
            f"{self.provider_name.title()} adapter requires an API key. "
            f"Set {self.settings_key}{env_hint} before creating the adapter."
        )

    def _stub_result(
        self,
        request: AnalysisRequest,
        *,
        summary: str,
        uncertainty: str,
    ) -> AnalysisResult:
        return AnalysisResult(
            provider=self.provider_name,
            status="stub",
            summary=summary,
            observations=[],
            issues=[],
            recommended_action=None,
            uncertainty=uncertainty,
            follow_up_questions=[],
            confidence=None,
            raw_response=None,
        )

    @abstractmethod
    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        raise NotImplementedError

