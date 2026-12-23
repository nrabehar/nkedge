from __future__ import annotations

import json
import os
import shutil
import subprocess
from collections.abc import Iterable, Mapping, Sequence
from datetime import datetime
from pathlib import Path
from typing import Any

from .errors import EngineError, EngineNotFound
from .models import (
    Backtest,
    Candle,
    CandleSeries,
    Diagnostic,
    Export,
    Optimization,
    RunResult,
    ScriptInfo,
    build,
    camel,
)

CLI_RELATIVE = Path("packages") / "script" / "dist" / "nkscript-cli.mjs"

Candles = CandleSeries | Iterable[Candle | Mapping[str, Any]] | Any


def locate_cli() -> Path:
    configured = os.environ.get("NKEDGE_CLI")
    if configured:
        path = Path(configured)
        if path.is_file():
            return path
        raise EngineNotFound(f"NKEDGE_CLI points to {path}, which does not exist")
    for parent in Path(__file__).resolve().parents:
        candidate = parent / CLI_RELATIVE
        if candidate.is_file():
            return candidate
    raise EngineNotFound(
        "The NkScript engine is not built. Run `npm run build:cli` in packages/script or set NKEDGE_CLI"
    )


def locate_node() -> str:
    configured = os.environ.get("NKEDGE_NODE")
    found = configured or shutil.which("node")
    if not found:
        raise EngineNotFound("Node.js 26 or later is needed to run NkScript. Install it or set NKEDGE_NODE")
    return found


def _seconds(value: Any) -> float:
    if isinstance(value, datetime):
        return value.timestamp()
    if hasattr(value, "timestamp"):
        return float(value.timestamp())
    return float(value)


def _wire_candle(item: Candle | Mapping[str, Any]) -> dict[str, float]:
    if isinstance(item, Candle):
        return {
            "time": item.time,
            "open": item.open,
            "high": item.high,
            "low": item.low,
            "close": item.close,
            "volume": item.volume,
        }
    return {
        "time": _seconds(item["time"]),
        "open": float(item["open"]),
        "high": float(item["high"]),
        "low": float(item["low"]),
        "close": float(item["close"]),
        "volume": float(item.get("volume", 0.0)),
    }


def wire_candles(candles: Candles) -> list[dict[str, float]]:
    if isinstance(candles, CandleSeries):
        return [_wire_candle(item) for item in candles.candles]
    if hasattr(candles, "to_dict") and hasattr(candles, "columns"):
        frame = candles.reset_index() if "time" not in candles.columns else candles
        return [_wire_candle(row) for row in frame.to_dict("records")]
    return [_wire_candle(item) for item in candles]


def _wire_frames(frames: Mapping[int, Candles] | None) -> dict[str, list[dict[str, float]]]:
    return {str(int(seconds)): wire_candles(items) for seconds, items in (frames or {}).items()}


def _spacing(items: list[Candle]) -> int:
    gaps = sorted(int(later.time - earlier.time) for earlier, later in zip(items, items[1:]))
    return max(1, gaps[len(gaps) // 2]) if gaps else 1


def series_step(series: CandleSeries) -> int:
    return series.seconds if series.seconds is not None else _spacing(series.candles)


def _step(candles: Candles, step: int | None) -> int:
    if step is not None:
        return step
    if isinstance(candles, CandleSeries):
        return series_step(candles)
    return 60


class Engine:
    def __init__(self, cli: str | Path | None = None, node: str | None = None, timeout: float = 600.0) -> None:
        self.cli = Path(cli) if cli else locate_cli()
        self.node = node or locate_node()
        self.timeout = timeout

    def request(self, payload: Mapping[str, Any]) -> dict[str, Any]:
        try:
            body = json.dumps(payload, allow_nan=False).encode()
        except ValueError as error:
            raise EngineError("bad-request", f"The request has a NaN or infinite number: {error}") from error
        done = subprocess.run(
            [self.node, str(self.cli)],
            input=body,
            capture_output=True,
            timeout=self.timeout,
            check=False,
        )
        if done.returncode != 0:
            raise EngineError("crashed", done.stderr.decode(errors="replace").strip() or "The engine stopped")
        reply = json.loads(done.stdout)
        if not reply.get("ok"):
            error = reply.get("error", {})
            raise EngineError(error.get("code", "failed"), error.get("message", "The engine refused the request"))
        return reply

    def check(self, source: str, *, step: int = 60, params: Mapping[str, Any] | None = None) -> ScriptInfo:
        reply = self.request({"command": "check", "source": source, "step": step, "params": dict(params or {})})
        return ScriptInfo.from_wire(reply)

    def _market(
        self,
        source: str,
        candles: Candles,
        step: int | None,
        params: Mapping[str, Any] | None,
        symbol: Mapping[str, Any] | None,
        frames: Mapping[int, Candles] | None,
    ) -> dict[str, Any]:
        market: dict[str, Any] = {
            "source": source,
            "candles": wire_candles(candles),
            "step": _step(candles, step),
            "params": dict(params or {}),
            "frames": _wire_frames(frames),
        }
        if symbol:
            market["symbol"] = dict(symbol)
        return market

    def run(
        self,
        source: str,
        candles: Candles,
        *,
        step: int | None = None,
        params: Mapping[str, Any] | None = None,
        symbol: Mapping[str, Any] | None = None,
        frames: Mapping[int, Candles] | None = None,
        live: bool = False,
    ) -> RunResult:
        payload = {"command": "run", "live": live, **self._market(source, candles, step, params, symbol, frames)}
        reply = self.request(payload)
        return RunResult(
            outputs=reply["outputs"],
            alerts=reply["alerts"],
            orders=reply["orders"],
            params=reply["params"],
            error=reply["error"],
        )

    def backtest(
        self,
        source: str,
        candles: Candles,
        *,
        step: int | None = None,
        params: Mapping[str, Any] | None = None,
        strategy: Mapping[str, Any] | None = None,
        symbol: Mapping[str, Any] | None = None,
        frames: Mapping[int, Candles] | None = None,
    ) -> Backtest:
        payload = {
            "command": "backtest",
            "strategy": {camel(key): value for key, value in (strategy or {}).items()},
            **self._market(source, candles, step, params, symbol, frames),
        }
        return Backtest.from_wire(self.request(payload))

    def optimize(
        self,
        source: str,
        candles: Candles,
        grid: Mapping[str, Sequence[Any]],
        *,
        metric: str = "netProfit",
        top: int = 10,
        validation: float = 0.0,
        step: int | None = None,
        params: Mapping[str, Any] | None = None,
        strategy: Mapping[str, Any] | None = None,
        symbol: Mapping[str, Any] | None = None,
        frames: Mapping[int, Candles] | None = None,
    ) -> Optimization:
        payload = {
            "command": "optimize",
            "grid": {name: list(values) for name, values in grid.items()},
            "metric": metric,
            "top": top,
            "validation": validation,
            "strategy": {camel(key): value for key, value in (strategy or {}).items()},
            **self._market(source, candles, step, params, symbol, frames),
        }
        return Optimization.from_wire(self.request(payload))

    def convert(self, source: str) -> str:
        return self.request({"command": "convert", "source": source})["source"]

    def export(self, source: str, target: str) -> Export:
        reply = self.request({"command": "export", "source": source, "target": target})
        return Export(code=reply["code"], diagnostics=[build(Diagnostic, item) for item in reply["diagnostics"]])
