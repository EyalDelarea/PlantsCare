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
        logger.warning("Failed to fetch image for Claude analysis: %s", url, exc_info=True)
        return None

    return base64.b64encode(response.content).decode("utf-8")


@register_provider("claude", "anthropic")
class ClaudeAdapter(BaseLLMAdapter):
    provider_name = "claude"
    api_key_env_var = "ANTHROPIC_API_KEY"
    settings_key = "anthropic_api_key"
    default_model = "claude-sonnet-4-6"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        import anthropic

        content: list[dict[str, object]] = []
        for url in request.image_urls:
            image_b64 = _fetch_image_b64(url)
            if image_b64 is None:
                continue
            content.append(
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": "image/jpeg",
                        "data": image_b64,
                    },
                }
            )

        content.append({"type": "text", "text": request.prompt or "נתח את הצמח בתמונה."})

        client = anthropic.Anthropic(api_key=self.api_key)
        message = client.messages.create(
            model=self.model,
            max_tokens=1024,
            system=build_system_prompt(request),
            messages=[{"role": "user", "content": content}],
        )

        raw = "".join(
            block.text for block in message.content if getattr(block, "text", None)
        )
        return parse_analysis_response(raw, provider=self.provider_name)
