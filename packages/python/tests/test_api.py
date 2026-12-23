from __future__ import annotations

from datetime import datetime, timezone

import pytest

import nkedge.api as module
from nkedge import ApiError, Client, NkedgeError

from conftest import INSTRUMENT, START, hourly


def test_instruments_and_find(api) -> None:
    client = Client(api.url)
    assert {item.symbol for item in client.instruments("usd")} == {"EURUSD", "GBPUSD"}
    assert client.find("eurusd").id == INSTRUMENT
    assert client.instrument(INSTRUMENT).symbol == "EURUSD"
    with pytest.raises(NkedgeError, match="ambiguous"):
        client.find("usd")
    with pytest.raises(NkedgeError, match="No instrument"):
        client.find("XAUUSD")


def test_resolutions(api) -> None:
    client = Client(api.url)
    assert client.seconds_of("4H") == 14_400
    assert client.resolution_for(86_400) == "1D"
    assert client.resolution_for(7) is None
    with pytest.raises(NkedgeError, match="Unknown resolution"):
        client.seconds_of("3H")


def test_latest_candles(api) -> None:
    client = Client(api.url)
    series = client.candles(INSTRUMENT, "1H", limit=10)
    assert len(series) == 10
    assert series.seconds == 3600
    assert series.candles[-1].time == hourly()[-1].time
    assert series.candles == sorted(series.candles, key=lambda item: item.time)
    assert series.to_frame().index.tz is not None if _has_pandas() else True


def _has_pandas() -> bool:
    try:
        import pandas
    except ImportError:
        return False
    return bool(pandas)


def test_candles_between_two_dates(api) -> None:
    client = Client(api.url)
    start = datetime.fromtimestamp(START + 10 * 3600, tz=timezone.utc)
    end = datetime.fromtimestamp(START + 20 * 3600, tz=timezone.utc)
    series = client.candles(INSTRUMENT, "1H", start=start, end=end, limit=100)
    assert [item.time for item in series.candles] == [START + hour * 3600 for hour in range(10, 20)]


def test_history_pages_forward_and_backward(api, monkeypatch) -> None:
    monkeypatch.setattr(module, "PAGE", 70)
    client = Client(api.url)
    forward = client.history(INSTRUMENT, "1H", start=START + 5 * 3600)
    assert [item.time for item in forward.candles] == [item.time for item in hourly()[5:]]
    backward = client.history(INSTRUMENT, "1H", start=START + 5 * 3600, end=START + 400 * 3600)
    assert [item.time for item in backward.candles] == [item.time for item in hourly()[5:400]]
    pages = [query for path, query in api.requests if path == "/candles"]
    assert len(pages) > 6


def test_errors(api) -> None:
    client = Client(api.url)
    with pytest.raises(ApiError) as raised:
        client.instrument("33333333-3333-4333-8333-333333333333")
    assert raised.value.status == 404
    assert "Instrument not found" in raised.value.message
    with pytest.raises(NkedgeError, match="Cannot reach"):
        Client("http://127.0.0.1:1/api/v1", timeout=1).resolutions()


def test_token_is_sent_as_bearer(api, monkeypatch) -> None:
    monkeypatch.delenv(module.TOKEN_ENV, raising=False)
    Client(api.url).resolutions()
    assert api.authorizations[-1] is None
    Client(api.url, token="nkt_explicit").resolutions()
    assert api.authorizations[-1] == "Bearer nkt_explicit"
    monkeypatch.setenv(module.TOKEN_ENV, "nkt_from_env")
    Client(api.url).resolutions()
    assert api.authorizations[-1] == "Bearer nkt_from_env"
