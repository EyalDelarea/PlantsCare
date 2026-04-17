from __future__ import annotations

from app.config import settings

try:
    from celery import Celery
except ModuleNotFoundError:
    from types import SimpleNamespace
    from typing import Callable, TypeVar

    F = TypeVar("F", bound=Callable[..., object])

    class _FallbackCelery:
        def __init__(self, name: str, *, broker: str, backend: str, include: list[str]) -> None:
            self.main = name
            self.broker = broker
            self.backend = backend
            self.include = include
            self.conf = SimpleNamespace(broker_url=broker)

        def task(self, name: str | None = None, **_: object):
            def decorator(func: F) -> F:
                func.delay = lambda *args, **kwargs: func(*args, **kwargs)  # type: ignore[attr-defined]
                func.apply_async = lambda args=None, kwargs=None, **opts: func(*(args or ()), **(kwargs or {}))  # type: ignore[attr-defined]
                func.name = name or getattr(func, "__name__", "task")
                return func

            return decorator

    celery_app = _FallbackCelery(
        "balcony",
        broker=settings.redis_url,
        backend=settings.redis_url,
        include=["app.tasks.thumbnail", "app.tasks.analysis"],
    )
else:
    celery_app = Celery(
        "balcony",
        broker=settings.redis_url,
        backend=settings.redis_url,
        include=["app.tasks.thumbnail", "app.tasks.analysis"],
    )

    celery_app.conf.update(
        task_default_queue="balcony",
        task_serializer="json",
        result_serializer="json",
        accept_content=["json"],
        timezone="Asia/Jerusalem",
        enable_utc=False,
        task_track_started=True,
        broker_connection_retry_on_startup=True,
        task_soft_time_limit=600,
        task_time_limit=660,
    )
