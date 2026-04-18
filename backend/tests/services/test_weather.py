from unittest.mock import MagicMock, patch
from datetime import datetime

import pytest

from app.llm.base import WeatherContext
from app.services.weather import _current_season, get_current_weather


_FAKE_OWM_RESPONSE = {
    "main": {"temp": 28.5, "humidity": 65},
    "weather": [{"description": "clear sky"}],
}


def _make_fake_response(data):
    resp = MagicMock()
    resp.json.return_value = data
    resp.raise_for_status = MagicMock()
    return resp


def test_returns_weather_context_on_success():
    fake_resp = _make_fake_response(_FAKE_OWM_RESPONSE)

    with patch("app.services.weather.httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.__enter__ = MagicMock(return_value=mock_client)
        mock_client.__exit__ = MagicMock(return_value=False)
        mock_client.get.return_value = fake_resp
        mock_client_cls.return_value = mock_client

        result = get_current_weather("Tel Aviv,IL", "fake-key")

    assert isinstance(result, WeatherContext)
    assert result.temp_c == 28.5
    assert result.humidity_pct == 65
    assert result.description == "clear sky"
    assert result.location == "Tel Aviv,IL"
    assert result.season in ("spring", "summer", "winter")


def test_returns_none_on_network_error():
    with patch("app.services.weather.httpx.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.__enter__ = MagicMock(return_value=mock_client)
        mock_client.__exit__ = MagicMock(return_value=False)
        mock_client.get.side_effect = Exception("network error")
        mock_client_cls.return_value = mock_client

        result = get_current_weather("Tel Aviv,IL", "fake-key")

    assert result is None


def test_returns_none_when_api_key_empty():
    result = get_current_weather("Tel Aviv,IL", "")
    assert result is None


def test_current_season_summer(monkeypatch):
    monkeypatch.setattr("app.services.weather.datetime", type("FakeDT", (), {"now": staticmethod(lambda: datetime(2025, 7, 15))})())
    assert _current_season() == "summer"


def test_current_season_winter(monkeypatch):
    monkeypatch.setattr("app.services.weather.datetime", type("FakeDT", (), {"now": staticmethod(lambda: datetime(2025, 1, 10))})())
    assert _current_season() == "winter"


def test_current_season_spring(monkeypatch):
    monkeypatch.setattr("app.services.weather.datetime", type("FakeDT", (), {"now": staticmethod(lambda: datetime(2025, 4, 5))})())
    assert _current_season() == "spring"
