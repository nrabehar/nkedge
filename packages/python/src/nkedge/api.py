from __future__ import annotations

import json
import os
from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .errors import ApiError, NkedgeError
from .models import Candle, CandleSeries, Instrument, Resolution, build

DEFAULT_URL = "http://localhost:8090/api/v1"
PAGE = 20_000
TOKEN_ENV = "NKEDGE_TOKEN"


def _epoch(value: datetime | float | int) -> float:
    return value.timestamp() if isinstance(value, datetime) else float(value)


def _iso(value: datetime | float | int | None) -> str | None:
    if value is None:
        return None
    moment = value if isinstance(value, datetime) else datetime.fromtimestamp(value, tz=timezone.utc)
    return moment.isoformat()


class Client:
    def __init__(self, base_url: str = DEFAULT_URL, timeout: float = 30.0, token: str | None = None) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.token = token or os.environ.get(TOKEN_ENV) or None
        self._resolutions: dict[str, int | None] | None = None

    def _get(self, path: str, query: Mapping[str, Any] | None = None) -> Any:
        pairs = {key: value for key, value in (query or {}).items() if value is not None}
        url = f"{self.base_url}{path}"
        if pairs:
            url = f"{url}?{urlencode(pairs)}"
        headers = {"Accept": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        request = Request(url, headers=headers)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                return json.load(response)
        except HTTPError as error:
            raise ApiError(error.code, self._detail(error)) from error
        except URLError as error:
            raise NkedgeError(f"Cannot reach {url}: {error.reason}") from error

    @staticmethod
    def _detail(error: HTTPError) -> str:
        try:
            body = json.load(error)
        except (ValueError, OSError):
            return str(error.reason)
        if isinstance(body, dict):
            return str(body.get("detail") or body.get("title") or error.reason)
        return str(error.reason)

    def instruments(self, query: str | None = None, *, type: str | None = None, limit: int = 50) -> list[Instrument]:
        rows = self._get("/instruments", {"q": query, "type": type, "limit": limit})
        return [build(Instrument, row) for row in rows]

    def instrument(self, identifier: str) -> Instrument:
        return build(Instrument, self._get(f"/instruments/{identifier}"))

    def find(self, symbol: str) -> Instrument:
        rows = self.instruments(symbol, limit=200)
        wanted = symbol.casefold()
        exact = [row for row in rows if row.symbol.casefold() == wanted]
        if len(exact) == 1:
            return exact[0]
        if len(exact) > 1:
            sources = ", ".join(sorted({row.source for row in exact}))
            raise NkedgeError(f"{symbol} exists in several sources: {sources}. Pass the instrument itself")
        if len(rows) == 1:
            return rows[0]
        raise NkedgeError(f"No instrument called {symbol}" if not rows else f"{symbol} is ambiguous: {len(rows)} matches")

    def resolutions(self) -> dict[str, int | None]:
        if self._resolutions is None:
            rows = self._get("/resolutions")
            self._resolutions = {item.code: item.seconds for item in (build(Resolution, row) for row in rows)}
        return self._resolutions

    def seconds_of(self, resolution: str) -> int | None:
        known = self.resolutions()
        if resolution not in known:
            raise NkedgeError(f"Unknown resolution {resolution}. Choose one of {', '.join(known)}")
        return known[resolution]

    def resolution_for(self, seconds: int) -> str | None:
        for code, value in self.resolutions().items():
            if value == seconds:
                return code
        return None

    def candles(
        self,
        instrument: Instrument | str,
        resolution: str,
        *,
        start: datetime | float | None = None,
        end: datetime | float | None = None,
        limit: int = 5000,
        price: str = "bid",
    ) -> CandleSeries:
        identifier = instrument if isinstance(instrument, str) else instrument.id
        body = self._get(
            "/candles",
            {
                "instrument": identifier,
                "resolution": resolution,
                "price": price,
                "from": _iso(start),
                "to": _iso(end),
                "limit": min(limit, PAGE),
            },
        )
        return self._series(body, resolution)

    def history(
        self,
        instrument: Instrument | str,
        resolution: str,
        *,
        start: datetime | float,
        end: datetime | float | None = None,
        price: str = "bid",
    ) -> CandleSeries:
        begin = _epoch(start)
        stop = None if end is None else _epoch(end)
        collected: dict[int, Candle] = {}
        window_start: float = begin
        window_end: float | None = stop
        while True:
            page = self.candles(
                instrument,
                resolution,
                start=begin if stop is not None else window_start,
                end=window_end,
                limit=PAGE,
                price=price,
            )
            fresh = [item for item in page.candles if item.time not in collected]
            for item in fresh:
                collected[item.time] = item
            if not fresh or len(page.candles) < PAGE:
                break
            if stop is None:
                window_start = float(max(collected))
            else:
                window_end = float(min(collected))
        ordered = sorted((item for item in collected.values() if item.time >= begin), key=lambda item: item.time)
        return CandleSeries(
            instrument=instrument if isinstance(instrument, str) else instrument.id,
            resolution=resolution,
            seconds=self.seconds_of(resolution),
            price=price,
            candles=ordered,
        )

    def _series(self, body: Mapping[str, Any], resolution: str) -> CandleSeries:
        return CandleSeries(
            instrument=body["instrument"],
            resolution=body["resolution"],
            seconds=self.seconds_of(resolution),
            price=body["price"],
            candles=[build(Candle, row) for row in body["candles"]],
        )
