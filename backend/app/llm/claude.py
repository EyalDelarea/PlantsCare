from __future__ import annotations

from app.llm.base import AnalysisRequest, AnalysisResult, BaseLLMAdapter


class ClaudeAdapter(BaseLLMAdapter):
    provider_name = "claude"
    api_key_env_var = "ANTHROPIC_API_KEY"
    settings_key = "anthropic_api_key"
    default_model = "claude-3-5-sonnet-latest"

    def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        return self._stub_result(
            request,
            summary="Claude adapter scaffold is wired, but provider execution is not implemented yet.",
            uncertainty="The async plumbing is ready; the Claude API call path still needs a real prompt and response parser.",
        )

