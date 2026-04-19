from __future__ import annotations

import base64
import logging
from typing import Optional

import httpx

from app.llm.base import AnalysisRequest, AnalysisResult
from app.llm.prompt import build_system_prompt, parse_analysis_response
from app.llm.registry import register_provider

logger = logging.getLogger(__name__)


def _fetch_image_b64(url: str) -> Optional[str]:
    try:
        with httpx.Client(timeout=30) as client:
            response = client.get(url)
            response.raise_for_status()
    except Exception:
        logger.warning("Failed to fetch image for Ollama analysis: %s", url, exc_info=True)
        return None

    return base64.b64encode(response.content).decode("utf-8")


@register_provider("ollama")
class OllamaAdapter:
    provider_name = "ollama"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        model: str | None = None,
    ) -> None:
        from app.config import settings

        self.base_url = (
            base_url
            or getattr(settings, "ollama_base_url", "http://localhost:11434")
        ).rstrip("/")
        self.model = model or getattr(settings, "ollama_model", "gemma4:26b")

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        payload = self._build_payload(request)

        try:
            timeout = httpx.Timeout(connect=30.0, read=600.0, write=30.0, pool=30.0)
            with httpx.Client(timeout=timeout) as client:
                response = client.post(
                    f"{self.base_url}/api/chat",
                    json=payload,
                    timeout=timeout,
                )
                try:
                    response.raise_for_status()
                except httpx.HTTPStatusError as exc:
                    if exc.response.status_code == 404:
                        raise RuntimeError(
                            f"Model {self.model} not found. Run: ollama pull {self.model}"
                        ) from exc
                    raise
        except httpx.ConnectError as exc:
            raise RuntimeError(
                f"Ollama is not running at {self.base_url}. Start it with: ollama serve"
            ) from exc

        raw = response.json().get("message", {}).get("content", "")
        return parse_analysis_response(raw, provider=self.provider_name)

    def _build_payload(self, request: AnalysisRequest) -> dict:
        images = []
        for url in request.image_urls:
            image_b64 = _fetch_image_b64(url)
            if image_b64 is not None:
                images.append(image_b64)

        user_message: dict[str, object] = {
            "role": "user",
            "content": request.prompt or "נתח את הצמח בתמונה.",
        }
        if images:
            user_message["images"] = images

        return {
            "model": self.model,
            "stream": False,
            "messages": [
                {"role": "system", "content": build_system_prompt(request)},
                user_message,
            ],
        }
