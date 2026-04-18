from __future__ import annotations

import base64
import logging
from typing import Optional

import httpx

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter
from app.llm.prompt import build_system_prompt, parse_analysis_response
from app.llm.registry import register_provider

logger = logging.getLogger(__name__)


def _fetch_image_b64(url: str) -> Optional[str]:
    try:
        with httpx.Client(timeout=30) as client:
            response = client.get(url)
            response.raise_for_status()
    except Exception:
        logger.warning("Failed to fetch image for Gemini analysis: %s", url, exc_info=True)
        return None

    return base64.b64encode(response.content).decode("utf-8")


@register_provider("gemini", "google")
class GeminiAdapter(BaseLLMAdapter):
    provider_name = "gemini"
    api_key_env_var = "GEMINI_API_KEY"
    settings_key = "gemini_api_key"
    default_model = "gemma-3-27b-it"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        import google.generativeai as genai

        genai.configure(api_key=self.api_key)
        model = genai.GenerativeModel(
            model_name=self.model,
            system_instruction=build_system_prompt(request),
        )

        parts: list[object] = []
        for url in request.image_urls:
            image_b64 = _fetch_image_b64(url)
            if image_b64 is None:
                continue
            parts.append(
                {
                    "inline_data": {
                        "mime_type": "image/jpeg",
                        "data": image_b64,
                    }
                }
            )

        parts.append(request.prompt or "נתח את הצמח בתמונה.")
        response = model.generate_content(parts)
        return parse_analysis_response(response.text, provider=self.provider_name)
