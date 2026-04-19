from __future__ import annotations

import logging
from datetime import datetime
from typing import Optional

import httpx

from app.llm.base import WeatherContext

logger = logging.getLogger(__name__)

_OPENWEATHERMAP_URL = "https://api.openweathermap.org/data/2.5/weather"


def _current_season() -> str:
    month = datetime.now().month
    if month in (3, 4, 5):
        return "spring"
    if month in (6, 7, 8, 9, 10):
        return "summer"
    return "winter"


def get_current_weather(location: str, api_key: str) -> Optional[WeatherContext]:
    if not api_key:
        return None
    try:
        with httpx.Client(timeout=5) as client:
            resp = client.get(
                _OPENWEATHERMAP_URL,
                params={"q": location, "appid": api_key, "units": "metric"},
            )
            resp.raise_for_status()
            data = resp.json()
        return WeatherContext(
            location=location,
            temp_c=round(data["main"]["temp"], 1),
            humidity_pct=int(data["main"]["humidity"]),
            description=data["weather"][0]["description"],
            season=_current_season(),
        )
    except Exception:
        logger.debug("Weather fetch failed for %s — continuing without it", location, exc_info=True)
        return None
