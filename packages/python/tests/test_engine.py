from __future__ import annotations

import math

import pytest

from nkedge import Candle, CandleSeries, Engine, EngineError
from nkedge.engine import wire_candles

from conftest import aggregate, hourly

STRATEGY = """strategy("S", capital=1000, size=100)
length = input(5, min=2, max=50)
fast = ema(close, length)
slow = ema(close, 20)
enter long when crossover(fast, slow)
exit long when crossunder(fast, slow)
"""

MTF = """strategy("T", capital=1000, size=100)
trend = on "4H": ema(close, 5)
fast = ema(close, 3)
enter long when crossover(close, trend)
exit long when crossunder(close, trend)
"""


def test_check_describes_the_script(engine: Engine) -> None:
    info = engine.check(STRATEGY, step=3600)
    assert info.kind == "strategy"
    assert info.title == "S"
    assert [item.name for item in info.inputs] == ["length"]
    assert info.inputs[0].min == 2
    assert info.resolved == {"length": 5}
    assert info.frames == []
    assert info.errors == []


def test_check_lists_required_frames_and_diagnostics(engine: Engine) -> None:
    assert [(item.text, item.seconds) for item in engine.check(MTF, step=3600).frames] == [("4H", 14_400)]
    broken = engine.check('indicator("T")\nshow nope')
    assert [(item.code, item.line, item.column) for item in broken.errors] == [("S001", 2, 6)]


def test_backtest_gives_typed_results(engine: Engine) -> None:
    result = engine.backtest(STRATEGY, hourly(), step=3600, params={"length": 8})
    assert result.trades
    assert result.metrics.all.trades == len(result.trades)
    assert result.metrics.risk.initial_capital == 1000
    assert len(result.equity) == 600
    assert result.trades[0].entry_time > 1_767_571_200
    assert result.error is None


def test_strategy_properties_are_given_in_snake_case(engine: Engine) -> None:
    free = engine.backtest(STRATEGY, hourly())
    costly = engine.backtest(STRATEGY, hourly(), strategy={"commission": 5, "fill": "close"})
    assert costly.settings["fill"] == "close"
    assert costly.metrics.all.net_profit < free.metrics.all.net_profit


def test_the_step_comes_from_a_series(engine: Engine) -> None:
    series = CandleSeries("x", "1H", 3600, "bid", hourly())
    assert engine.backtest(MTF.replace('on "4H"', 'on "1D"'), series, frames={86_400: aggregate(hourly(), 86_400)}).trades is not None


def test_frames_feed_on_blocks(engine: Engine) -> None:
    base = hourly()
    with_frames = engine.backtest(MTF, base, step=3600, frames={14_400: aggregate(base, 14_400)})
    assert with_frames.error is None
    assert with_frames.trades


def test_run_returns_series_with_gaps_as_none(engine: Engine) -> None:
    result = engine.run('indicator("T")\nshow sma(close, 3) as "Mean"', hourly(5))
    values = result.series("Mean")
    assert values[:2] == [None, None]
    assert values[2] == pytest.approx(sum(item.close for item in hourly(3)) / 3)
    with pytest.raises(KeyError):
        result.series("Other")


def test_optimize_ranks_and_validates(engine: Engine) -> None:
    result = engine.optimize(STRATEGY, hourly(), {"length": [3, 5, 8, 13]}, top=2, validation=0.3, step=3600)
    assert result.combinations == 4
    assert (result.training_bars, result.validation_bars) == (420, 180)
    assert len(result.results) == 2
    first, second = result.results
    assert first.score is not None and second.score is not None
    assert first.score >= second.score
    assert first.validation is not None
    alone = engine.backtest(STRATEGY, hourly()[:420], params=first.params)
    assert alone.metrics.all.net_profit == pytest.approx(first.score)


def test_errors_carry_the_engine_code(engine: Engine) -> None:
    with pytest.raises(EngineError) as raised:
        engine.backtest('indicator("x")\nshow nope', hourly(3))
    assert raised.value.code == "invalid-script"
    assert "S001" in raised.value.message
    with pytest.raises(EngineError) as raised:
        engine.optimize(STRATEGY, hourly(), {"length": [3]}, metric="luck")
    assert raised.value.code == "unknown-metric"
    with pytest.raises(EngineError) as raised:
        engine.backtest(STRATEGY, hourly(), strategy={"sizing": "all"})
    assert "strategy.sizing" in raised.value.message


def test_a_nan_in_the_data_is_refused_before_the_engine_runs(engine: Engine) -> None:
    rows = hourly(3)
    rows[1] = Candle(rows[1].time, math.nan, 1.0, 1.0, 1.0)
    with pytest.raises(EngineError) as raised:
        engine.run('indicator("T")\nshow close', rows)
    assert raised.value.code == "bad-request"


def test_convert_and_export(engine: Engine) -> None:
    assert engine.convert('indicator "T" { overlay: true }\nshow close') == 'indicator("T", overlay=True)\n\nshow close\n'
    pine = engine.export(STRATEGY, "pine")
    assert pine.ok
    assert 'strategy("S"' in pine.code
    mql = engine.export(STRATEGY, "mql5")
    assert mql.ok
    assert "void OnTick()" in mql.code
    trailing = engine.export('strategy "T"\nenter long when close > open { trail: 2 }', "mql5")
    assert not trailing.ok
    assert trailing.diagnostics[0].code == "E120"


def test_candles_can_be_plain_rows_or_a_frame(engine: Engine) -> None:
    rows = [
        {"time": item.time, "open": item.open, "high": item.high, "low": item.low, "close": item.close}
        for item in hourly(30)
    ]
    assert wire_candles(rows)[0]["volume"] == 0.0
    pandas = pytest.importorskip("pandas")
    frame = pandas.DataFrame(rows)
    assert wire_candles(frame) == wire_candles(rows)
    indexed = frame.assign(time=pandas.to_datetime(frame["time"], unit="s", utc=True)).set_index("time")
    assert wire_candles(indexed) == wire_candles(rows)
    assert len(engine.run('indicator("T")\nshow close', frame).outputs) == 1


def test_frames_of_results(engine: Engine) -> None:
    pytest.importorskip("pandas")
    result = engine.backtest(STRATEGY, hourly())
    trades = result.trades_frame()
    assert len(trades) == len(result.trades)
    assert str(trades["entry_time"].dt.tz) == "UTC"
    ranking = engine.optimize(STRATEGY, hourly(), {"length": [3, 8]}, validation=0.3).to_frame()
    assert list(ranking["length"])
    assert "validation_net_profit" in ranking
    series = CandleSeries("x", "1H", 3600, "bid", hourly(5)).to_frame()
    assert list(series.columns) == ["open", "high", "low", "close", "volume"]
