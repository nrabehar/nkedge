from __future__ import annotations

import json
import math
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import parse_qs, urlparse

import pytest

from nkedge import Candle, Engine
from nkedge.errors import EngineNotFound

START = 1_767_571_200
HOUR = 3600
INSTRUMENT = "11111111-1111-4111-8111-111111111111"
OTHER = "22222222-2222-4222-8222-222222222222"

RESOLUTIONS = {"1H": 3600, "4H": 14_400, "1D": 86_400}


def hourly(count: int = 600) -> list[Candle]:
    rows = []
    for index in range(count):
        close = 100 + math.sin(index / 9) * 8 + index * 0.02
        rows.append(
            Candle(
                time=START + index * HOUR,
                open=close - 0.3,
                high=close + 1.0,
                low=close - 1.0,
                close=close,
                volume=10.0,
            )
        )
    return rows


def aggregate(rows: list[Candle], seconds: int) -> list[Candle]:
    buckets: dict[int, list[Candle]] = {}
    for row in rows:
        buckets.setdefault(row.time - row.time % seconds, []).append(row)
    return [
        Candle(
            time=start,
            open=group[0].open,
            high=max(item.high for item in group),
            low=min(item.low for item in group),
            close=group[-1].close,
            volume=sum(item.volume for item in group),
        )
        for start, group in sorted(buckets.items())
    ]


class FakeApi:
    def __init__(self) -> None:
        base = hourly()
        self.data = {code: aggregate(base, seconds) for code, seconds in RESOLUTIONS.items()}
        self.requests: list[tuple[str, dict[str, str]]] = []
        self.authorizations: list[str | None] = []
        self.instruments = [
            {"id": INSTRUMENT, "symbol": "EURUSD", "name": "Euro / US Dollar", "type": "forex", "source": "demo"},
            {"id": OTHER, "symbol": "GBPUSD", "name": "Pound / US Dollar", "type": "forex", "source": "demo"},
        ]


def make_handler(api: FakeApi) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args: Any) -> None:
            return

        def reply(self, status: int, body: Any) -> None:
            payload = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            query = {key: values[0] for key, values in parse_qs(parsed.query).items()}
            path = parsed.path.removeprefix("/api/v1")
            api.requests.append((path, query))
            api.authorizations.append(self.headers.get("Authorization"))
            if path == "/resolutions":
                self.reply(200, [{"code": code, "seconds": seconds} for code, seconds in RESOLUTIONS.items()])
            elif path == "/instruments":
                needle = query.get("q", "").casefold()
                self.reply(200, [row for row in api.instruments if needle in row["symbol"].casefold()])
            elif path.startswith("/instruments/"):
                found = [row for row in api.instruments if row["id"] == path.rsplit("/", 1)[1]]
                if found:
                    self.reply(200, found[0])
                else:
                    self.reply(404, {"title": "Not Found", "detail": "Instrument not found"})
            elif path == "/candles":
                self.candles(query)
            else:
                self.reply(404, {"title": "Not Found"})

        def candles(self, query: dict[str, str]) -> None:
            if query.get("instrument") != INSTRUMENT:
                self.reply(404, {"title": "Not Found", "detail": "Instrument not found"})
                return
            rows = api.data[query["resolution"]]
            lower = datetime.fromisoformat(query["from"]).timestamp() if "from" in query else None
            upper = datetime.fromisoformat(query["to"]).timestamp() if "to" in query else None
            picked = [
                row
                for row in rows
                if (lower is None or row.time >= lower) and (upper is None or row.time < upper)
            ]
            limit = int(query.get("limit", "5000"))
            if lower is not None and upper is None:
                picked = picked[:limit]
            else:
                picked = picked[-limit:]
            self.reply(
                200,
                {
                    "instrument": query["instrument"],
                    "resolution": query["resolution"],
                    "price": query.get("price", "bid"),
                    "candles": [
                        {
                            "time": row.time,
                            "open": row.open,
                            "high": row.high,
                            "low": row.low,
                            "close": row.close,
                            "volume": row.volume,
                        }
                        for row in picked
                    ],
                },
            )

    return Handler


@pytest.fixture
def api() -> Any:
    state = FakeApi()
    server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(state))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    state.url = f"http://127.0.0.1:{server.server_address[1]}/api/v1"
    yield state
    server.shutdown()
    thread.join()


@pytest.fixture(scope="session")
def engine() -> Engine:
    try:
        return Engine()
    except EngineNotFound as error:
        pytest.skip(str(error))
