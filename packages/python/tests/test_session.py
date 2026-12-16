from __future__ import annotations

import pytest

from nkedge import Client, Engine, NkedgeError, Session, Window

from conftest import hourly

MTF = """strategy("T", capital=1000, size=100)
length = input(5, min=2, max=50)
trend = on "4H": ema(close, length)
enter long when crossover(close, trend)
exit long when crossunder(close, trend)
"""


@pytest.fixture
def session(api, engine: Engine) -> Session:
    return Session(Client(api.url), engine)


def test_backtest_fetches_the_higher_timeframes_the_script_needs(api, session: Session) -> None:
    result = session.backtest(MTF, "EURUSD", "1H", params={"length": 4}, window=Window(limit=600))
    assert result.trades
    requested = {query["resolution"] for path, query in api.requests if path == "/candles"}
    assert requested == {"1H", "4H"}
    series = session.load("EURUSD", "1H", Window(limit=600))
    frames = session.frames_for(session.engine.check(MTF, step=3600), session.resolve("EURUSD"), series)
    direct = session.engine.backtest(MTF, series, params={"length": 4}, frames=frames)
    assert [item.pnl for item in direct.trades] == [item.pnl for item in result.trades]


def test_a_window_with_a_start_pages_through_history(api, session: Session) -> None:
    result = session.backtest(MTF, "EURUSD", "1H", window=Window(start=hourly()[100].time))
    assert len(result.equity) == 500


def test_optimize_through_the_session(session: Session) -> None:
    ranking = session.optimize(MTF, "EURUSD", "1H", {"length": [3, 5, 8]}, top=2, window=Window(limit=600))
    assert ranking.combinations == 3
    assert ranking.results[0].validation is not None


def test_run_of_an_indicator(session: Session) -> None:
    result = session.run('indicator("T")\nshow sma(close, 3) as "Mean"', "EURUSD", "1H", window=Window(limit=50))
    assert len(result.series("Mean")) == 50


def test_script_errors_stop_before_any_data_is_charged(api, session: Session) -> None:
    with pytest.raises(NkedgeError, match="S001"):
        session.backtest('strategy("x")\nenter long when nope', "EURUSD", "1H")


def test_instruments_can_be_given_by_id(session: Session) -> None:
    from conftest import INSTRUMENT

    assert session.resolve(INSTRUMENT).symbol == "EURUSD"
    assert session.resolve(session.resolve("EURUSD")).symbol == "EURUSD"
