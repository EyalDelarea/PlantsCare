from __future__ import annotations

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter


class GeminiAdapter(BaseLLMAdapter):
    provider_name = "gemini"
    api_key_env_var = "GEMINI_API_KEY"
    settings_key = "gemini_api_key"
    default_model = "gemini-1.5-pro"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        return self._stub_result(
            request,
            summary="Gemini adapter scaffold is wired, but provider execution is not implemented yet.",
            uncertainty="The async plumbing is ready; the Gemini API call path still needs a real prompt and response parser.",
        )

