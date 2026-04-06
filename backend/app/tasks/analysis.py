from __future__ import annotations

from app.llm.base import AnalysisRequest
from app.services.analysis_service import AnalysisService
from app.tasks.celery_app import celery_app


@celery_app.task(name="app.tasks.analysis.run_analysis")
def run_analysis(payload: dict) -> dict:
    request = AnalysisRequest(**payload)
    service = AnalysisService()
    result = service.analyze(request)
    return service.serialize_result(result)

