from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from .api import Client
from .engine import Engine, series_step
from .errors import NkedgeError
from .models import Backtest, CandleSeries, Instrument, Optimization, RunResult, ScriptInfo

UUID_LENGTH = 36


@dataclass(frozen=True, slots=True)
class Window:
    start: datetime | float | None = None
    end: datetime | float | None = None
    limit: int = 5000
    price: str = "bid"


@dataclass(frozen=True, slots=True)
class Prepared:
    series: CandleSeries
    frames: dict[int, CandleSeries]
    info: ScriptInfo
    symbol: dict[str, Any]


class Session:
    def __init__(self, client: Client | None = None, engine: Engine | None = None) -> None:
        self.client = client or Client()
        self.engine = engine or Engine()

    def resolve(self, instrument: Instrument | str) -> Instrument:
        if isinstance(instrument, Instrument):
            return instrument
        if len(instrument) == UUID_LENGTH and instrument.count("-") == 4:
            return self.client.instrument(instrument)
        return self.client.find(instrument)

    def load(self, instrument: Instrument | str, resolution: str, window: Window | None = None) -> CandleSeries:
        target = self.resolve(instrument)
        spec = window or Window()
        if spec.start is not None:
            return self.client.history(target, resolution, start=spec.start, end=spec.end, price=spec.price)
        return self.client.candles(target, resolution, end=spec.end, limit=spec.limit, price=spec.price)

    def frames_for(self, info: ScriptInfo, instrument: Instrument, series: CandleSeries) -> dict[int, CandleSeries]:
        frames: dict[int, CandleSeries] = {}
        first = series.candles[0].time if series.candles else 0
        for frame in info.frames:
            if frame.months > 0:
                monthly = f"MN{frame.months}"
                if monthly in self.client.resolutions():
                    frames[-frame.months] = self.client.history(instrument, monthly, start=first, price=series.price)
                continue
            code = self.client.resolution_for(frame.seconds)
            if code is None:
                raise NkedgeError(f"The API has no {frame.text} candles, so the script cannot use on {frame.text}")
            frames[frame.seconds] = self.client.history(instrument, code, start=first, price=series.price)
        return frames

    def prepare(
        self,
        source: str,
        instrument: Instrument | str,
        resolution: str,
        params: Mapping[str, Any] | None,
        window: Window | None,
        symbol: Mapping[str, Any] | None,
    ) -> Prepared:
        target = self.resolve(instrument)
        series = self.load(target, resolution, window)
        info = self.engine.check(source, step=series_step(series), params=params)
        if info.errors:
            raise NkedgeError("; ".join(f"{item.line}:{item.column} {item.code} {item.message}" for item in info.errors))
        return Prepared(
            series=series,
            frames=self.frames_for(info, target, series),
            info=info,
            symbol={"ticker": target.symbol, **(symbol or {})},
        )

    def run(
        self,
        source: str,
        instrument: Instrument | str,
        resolution: str,
        *,
        params: Mapping[str, Any] | None = None,
        window: Window | None = None,
        symbol: Mapping[str, Any] | None = None,
    ) -> RunResult:
        ready = self.prepare(source, instrument, resolution, params, window, symbol)
        return self.engine.run(source, ready.series, params=params, frames=ready.frames, symbol=ready.symbol)

    def backtest(
        self,
        source: str,
        instrument: Instrument | str,
        resolution: str,
        *,
        params: Mapping[str, Any] | None = None,
        strategy: Mapping[str, Any] | None = None,
        window: Window | None = None,
        symbol: Mapping[str, Any] | None = None,
    ) -> Backtest:
        ready = self.prepare(source, instrument, resolution, params, window, symbol)
        return self.engine.backtest(
            source, ready.series, params=params, strategy=strategy, frames=ready.frames, symbol=ready.symbol
        )

    def optimize(
        self,
        source: str,
        instrument: Instrument | str,
        resolution: str,
        grid: Mapping[str, Sequence[Any]],
        *,
        metric: str = "netProfit",
        top: int = 10,
        validation: float = 0.3,
        params: Mapping[str, Any] | None = None,
        strategy: Mapping[str, Any] | None = None,
        window: Window | None = None,
        symbol: Mapping[str, Any] | None = None,
    ) -> Optimization:
        ready = self.prepare(source, instrument, resolution, params, window, symbol)
        return self.engine.optimize(
            source,
            ready.series,
            grid,
            metric=metric,
            top=top,
            validation=validation,
            params=params,
            strategy=strategy,
            frames=ready.frames,
            symbol=ready.symbol,
        )
