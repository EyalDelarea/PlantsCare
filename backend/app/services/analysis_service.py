from __future__ import annotations

from dataclasses import asdict
from typing import Optional, Sequence

from app.llm.base import AnalysisRequest, AnalysisResult, LLMAdapter
from app.llm.factory import create_llm_adapter
from app.services.storage import StorageService, get_storage_service


class AnalysisService:
    """Orchestrates storage-backed photo analysis requests."""

    def __init__(
        self,
        *,
        storage_service: Optional[StorageService] = None,
        llm_adapter: Optional[LLMAdapter] = None,
    ) -> None:
        self.storage_service = storage_service or get_storage_service()
        self.llm_adapter = llm_adapter or create_llm_adapter()

    def build_request(
        self,
        *,
        plant_slug: str,
        image_keys: Sequence[str] | None = None,
        plant_name_he: str | None = None,
        plant_name_en: str | None = None,
        planter_name: str | None = None,
        notes: str | None = None,
        prompt: str | None = None,
        temperature_c: int | None = None,
        soil_moisture_pct: int | None = None,
        sun_hours: float | None = None,
        extra_context: Optional[dict] = None,
    ) -> AnalysisRequest:
        image_urls = []
        for key in image_keys or []:
            image_urls.append(self.storage_service.get_presigned_url(key))
        return AnalysisRequest(
            plant_slug=plant_slug,
            plant_name_he=plant_name_he,
            plant_name_en=plant_name_en,
            planter_name=planter_name,
            image_urls=image_urls,
            notes=notes,
            prompt=prompt,
            temperature_c=temperature_c,
            soil_moisture_pct=soil_moisture_pct,
            sun_hours=sun_hours,
            extra_context=extra_context or {},
        )

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        from app.config import settings
        from app.services.weather import get_current_weather

        if settings.weather_api_key and request.weather is None:
            request.weather = get_current_weather(settings.weather_location, settings.weather_api_key)
        return self.llm_adapter.analyze(request)

    def analyze_by_keys(
        self,
        *,
        plant_slug: str,
        image_keys: Sequence[str] | None = None,
        **kwargs,
    ) -> AnalysisResult:
        request = self.build_request(plant_slug=plant_slug, image_keys=image_keys, **kwargs)
        return self.analyze(request)

    @staticmethod
    def serialize_result(result: AnalysisResult) -> dict:
        return asdict(result)
