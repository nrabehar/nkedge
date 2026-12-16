import { script } from './define'
import type { BuiltinScript } from './define'

export const TIMEFRAME_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'pivots',
		'Pivot Points (Higher Timeframe)',
		'timeframe',
		`
indicator("Pivot Points", overlay=True, short="Pivots")

tf = input(
    "1D",
    options=["15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Timeframe",
)

top, bottom, last = on tf: (high.prev, low.prev, close.prev)

pivot = (top + bottom + last) / 3
reach = top - bottom

show pivot as "Pivot", color=#FF6D00, style=step
show 2 * pivot - bottom as "R1", color=#26A69A, style=step
show 2 * pivot - top as "S1", color=#EF5350, style=step
show pivot + reach as "R2", color=#26A69A, style=step
show pivot - reach as "S2", color=#EF5350, style=step
`,
	),
	script(
		'mtf-ma',
		'Multi-Timeframe Moving Average',
		'timeframe',
		`
indicator("Multi-Timeframe Moving Average", overlay=True, short="MTF MA")

tf = input(
    "1D",
    options=["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Timeframe",
)
length: int = input(20, min=1, max=500)
mode = input("Confirmed", options=["Confirmed", "Live"])

closed = on tf: ema(close, length)
developing = on tf live: ema(close, length)
value = developing if mode == "Live" else closed

show value as "MA", color=#FF6D00, width=2, style=step
`,
	),
	script(
		'mtf-levels',
		'Higher Timeframe High / Low',
		'timeframe',
		`
indicator("Higher Timeframe High / Low", overlay=True, short="HTF H/L")

tf = input(
    "1D",
    options=["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Timeframe",
)

top, bottom = on tf: (high, low)

show top as "High", color=#26A69A, style=step
show bottom as "Low", color=#EF5350, style=step
fill top to bottom, color=#787B861A
`,
	),
	script(
		'mtf-rsi',
		'Multi-Timeframe RSI',
		'timeframe',
		`
indicator("Multi-Timeframe RSI", overlay=False, short="MTF RSI", precision=2)

tf = input(
    "1H",
    options=["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Timeframe",
)
length: int = input(14, min=1, max=200)

value = on tf: rsi(close, length)

show value as "RSI", color=#7E57C2, style=step
level 70, color=gray, style=dashed
level 50, color=gray, style=dotted
level 30, color=gray, style=dashed
`,
	),
	script(
		'mtf-trend',
		'Higher Timeframe Trend',
		'timeframe',
		`
indicator("Higher Timeframe Trend", overlay=True, short="HTF Trend")

tf = input(
    "4H",
    options=["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Timeframe",
)
fastLength: int = input(20, min=1, max=200)
slowLength: int = input(50, min=2, max=400)

fast, slow = on tf: (ema(close, fastLength), ema(close, slowLength))
rising = fast > slow

show fast as "Fast", color=#2962FF, width=2, style=step
show slow as "Slow", color=#FF6D00, width=2, style=step
shade when rising, color=green.alpha(0.06)
shade when not rising, color=red.alpha(0.06)
`,
	),
]
