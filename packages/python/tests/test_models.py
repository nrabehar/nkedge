from __future__ import annotations

import pytest

from nkedge.models import Candle, build, camel, snake


def test_names_convert_both_ways() -> None:
    assert snake("maxConsecutiveWins") == "max_consecutive_wins"
    assert camel("max_consecutive_wins") == "maxConsecutiveWins"
    assert camel("capital") == "capital"


def test_build_keeps_the_known_fields_and_rejects_the_rest() -> None:
    candle = build(Candle, {"time": 1, "open": 1.0, "high": 2.0, "low": 0.5, "close": 1.5})
    assert candle.volume == 0.0
    assert candle.at.year == 1970
    with pytest.raises(TypeError):
        build(Candle, {"time": 1, "open": 1, "high": 1, "low": 1, "close": 1, "extra": 3})
