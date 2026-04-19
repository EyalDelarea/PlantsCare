from __future__ import annotations

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter
from app.llm.registry import register_provider


@register_provider("openai", "gpt")
class OpenAIAdapter(BaseLLMAdapter):
    provider_name = "openai"
    api_key_env_var = "OPENAI_API_KEY"
    settings_key = "openai_api_key"
    default_model = "gpt-4o-mini"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        return self._stub_result(
            request,
            summary="OpenAI adapter scaffold is wired, but provider execution is not implemented yet.",
            uncertainty="The async plumbing is ready; the OpenAI API call path still needs a real prompt and response parser.",
        )

