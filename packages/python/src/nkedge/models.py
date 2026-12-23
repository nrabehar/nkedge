from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field, fields
from datetime import datetime, timezone
from typing import Any, Mapping, Sequence, TypeVar

T = TypeVar("T")

_CAMEL = re.compile(r"(?<!^)(?=[A-Z])")


def snake(name: str) -> str:
    return _CAMEL.sub("_", name).lower()


def camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(part.capitalize() for part in rest)


def build(cls: type[T], data: Mapping[str, Any]) -> T:
    names = {item.name for item in fields(cls)}
    values = {snake(key): value for key, value in data.items()}
    unknown = set(values) - names
    if unknown:
        raise TypeError(f"{cls.__name__} does not know {sorted(unknown)}")
    return cls(**{key: value for key, value in values.items() if key in names})


def to_datetime(seconds: float) -> datetime:
    return datetime.fromtimestamp(seconds, tz=timezone.utc)


@dataclass(frozen=True, slots=True)
class Candle:
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0

    @property
    def at(self) -> datetime:
        return to_datetime(self.time)


@dataclass(frozen=True, slots=True)
class Instrument:
    id: str
    symbol: str
    name: str
    type: str
    source: str


@dataclass(frozen=True, slots=True)
class Resolution:
    code: str
    seconds: int | None


@dataclass(frozen=True, slots=True)
class CandleSeries:
    instrument: str
    resolution: str
    seconds: int | None
    price: str
    candles: list[Candle]

    def __len__(self) -> int:
        return len(self.candles)

    def to_frame(self) -> Any:
        return candles_frame(self.candles)


@dataclass(frozen=True, slots=True)
class Diagnostic:
    severity: str
    code: str
    message: str
    line: int
    column: int


@dataclass(frozen=True, slots=True)
class Input:
    name: str
    label: str
    kind: str
    default: Any
    min: float | None
    max: float | None
    step: float | None
    options: list[str] | None


@dataclass(frozen=True, slots=True)
class Frame:
    text: str
    seconds: int
    months: int


@dataclass(frozen=True, slots=True)
class ScriptInfo:
    kind: str
    title: str
    strategy: dict[str, Any] | None
    inputs: list[Input]
    resolved: dict[str, Any]
    frames: list[Frame]
    diagnostics: list[Diagnostic]

    @property
    def errors(self) -> list[Diagnostic]:
        return [item for item in self.diagnostics if item.severity == "error"]

    @classmethod
    def from_wire(cls, data: Mapping[str, Any]) -> ScriptInfo:
        return cls(
            kind=data["kind"],
            title=data["title"],
            strategy=data["strategy"],
            inputs=[build(Input, item) for item in data["params"]],
            resolved=data["resolved"],
            frames=[build(Frame, item) for item in data["frames"]],
            diagnostics=[build(Diagnostic, item) for item in data["diagnostics"]],
        )


@dataclass(frozen=True, slots=True)
class Trade:
    id: int
    side: str
    label: str
    entry_bar: int
    entry_time: float
    entry_price: float
    exit_bar: int
    exit_time: float
    exit_price: float
    exit_reason: str
    qty: float
    pnl: float
    pnl_percent: float
    commission: float
    run_up: float
    drawdown: float
    bars: int


@dataclass(frozen=True, slots=True)
class OpenTrade:
    id: int
    side: str
    label: str
    entry_bar: int
    entry_time: float
    entry_price: float
    qty: float
    stop: float | None
    target: float | None
    unrealized: float
    run_up: float
    drawdown: float


@dataclass(frozen=True, slots=True)
class TradeStats:
    trades: int
    winners: int
    losers: int
    net_profit: float
    gross_profit: float
    gross_loss: float
    profit_factor: float | None
    percent_profitable: float
    average_trade: float
    average_win: float
    average_loss: float
    payoff_ratio: float | None
    largest_win: float
    largest_loss: float
    max_consecutive_wins: int
    max_consecutive_losses: int
    average_bars: float
    average_bars_winners: float
    average_bars_losers: float
    commission: float


@dataclass(frozen=True, slots=True, kw_only=True)
class RiskStats:
    initial_capital: float
    final_equity: float
    total_return: float
    annualized_return: float | None = None
    buy_and_hold: float
    max_drawdown: float
    max_drawdown_percent: float
    max_run_up: float
    max_run_up_percent: float
    sharpe: float | None = None
    sortino: float | None = None
    exposure: float
    open_profit: float


@dataclass(frozen=True, slots=True)
class Metrics:
    all: TradeStats
    long: TradeStats
    short: TradeStats
    risk: RiskStats


@dataclass(frozen=True, slots=True)
class Backtest:
    settings: dict[str, Any]
    trades: list[Trade]
    open_trades: list[OpenTrade]
    equity: list[float]
    drawdown: list[float]
    metrics: Metrics
    pending: list[dict[str, Any]]
    error: dict[str, Any] | None

    @classmethod
    def from_wire(cls, data: Mapping[str, Any]) -> Backtest:
        metrics = data["metrics"]
        return cls(
            settings=data["settings"],
            trades=[build(Trade, item) for item in data["trades"]],
            open_trades=[build(OpenTrade, item) for item in data["openTrades"]],
            equity=data["equity"],
            drawdown=data["drawdown"],
            metrics=Metrics(
                all=build(TradeStats, metrics["all"]),
                long=build(TradeStats, metrics["long"]),
                short=build(TradeStats, metrics["short"]),
                risk=build(RiskStats, metrics["risk"]),
            ),
            pending=data["pending"],
            error=data["error"],
        )

    def trades_frame(self) -> Any:
        return records_frame(
            [asdict(item) for item in self.trades],
            ["entry_time", "exit_time"],
        )


@dataclass(frozen=True, slots=True, kw_only=True)
class Summary:
    trades: int
    net_profit: float
    total_return: float
    profit_factor: float | None
    percent_profitable: float
    max_drawdown_percent: float
    sharpe: float | None = None


@dataclass(frozen=True, slots=True)
class Candidate:
    params: dict[str, Any]
    score: float | None
    training: Summary
    validation: Summary | None


@dataclass(frozen=True, slots=True)
class Optimization:
    metric: str
    combinations: int
    training_bars: int
    validation_bars: int
    results: list[Candidate] = field(default_factory=list)

    @classmethod
    def from_wire(cls, data: Mapping[str, Any]) -> Optimization:
        return cls(
            metric=data["metric"],
            combinations=data["combinations"],
            training_bars=data["trainingBars"],
            validation_bars=data["validationBars"],
            results=[
                Candidate(
                    params=item["params"],
                    score=item["score"],
                    training=build(Summary, item["training"]),
                    validation=(
                        build(Summary, item["validation"])
                        if item.get("validation")
                        else None
                    ),
                )
                for item in data["results"]
            ],
        )

    def to_frame(self) -> Any:
        rows = []
        for item in self.results:
            row: dict[str, Any] = dict(item.params)
            row["score"] = item.score
            for key, value in asdict(item.training).items():
                row[f"training_{key}"] = value
            if item.validation is not None:
                for key, value in asdict(item.validation).items():
                    row[f"validation_{key}"] = value
            rows.append(row)
        return records_frame(rows, [])


@dataclass(frozen=True, slots=True)
class RunResult:
    outputs: list[dict[str, Any]]
    alerts: list[dict[str, Any]]
    orders: list[dict[str, Any]]
    params: dict[str, Any]
    error: dict[str, Any] | None

    def series(self, title: str) -> list[float | None]:
        for output in self.outputs:
            if output["kind"] == "series" and output["title"] == title:
                return output["values"]
        raise KeyError(title)

    def to_frame(self) -> Any:
        columns = {
            item["title"]: item["values"]
            for item in self.outputs
            if item["kind"] == "series"
        }
        return records_frame(
            [dict(zip(columns, row)) for row in zip(*columns.values())],
            [],
        )


@dataclass(frozen=True, slots=True)
class Export:
    code: str
    diagnostics: list[Diagnostic]

    @property
    def ok(self) -> bool:
        return not any(item.severity == "error" for item in self.diagnostics)


def _pandas() -> Any:
    try:
        import pandas
    except ImportError as error:
        raise ImportError("pip install nkedge[frames] to get DataFrames") from error
    return pandas


def records_frame(rows: Sequence[Mapping[str, Any]], seconds: Sequence[str]) -> Any:
    pandas = _pandas()
    frame = pandas.DataFrame(list(rows))
    for name in seconds:
        if name in frame:
            frame[name] = pandas.to_datetime(frame[name], unit="s", utc=True)
    return frame


def candles_frame(candles: Sequence[Candle]) -> Any:
    frame = records_frame([asdict(item) for item in candles], ["time"])
    return frame.set_index("time") if len(candles) > 0 else frame
