import { script } from './define'
import type { BuiltinScript } from './define'

export const STRATEGY_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'strategy-ma-cross',
		'Moving Average Cross',
		'strategy',
		`
strategy(
    "Moving Average Cross",
    overlay=True,
    short="MA Cross",
    capital=10000,
    size=100,
    commission=0.05,
)

fastLength: int = input(9, min=1, max=200)
slowLength: int = input(21, min=2, max=400)
stopAtr = input(2.0, min=0, max=20, step=0.1, label="Stop (ATR multiple, 0 = none)")
shorts = input(False, label="Trade short")

fast = ema(close, fastLength)
slow = ema(close, slowLength)
risk = atr(14) * stopAtr

show fast as "Fast", color=#2962FF
show slow as "Slow", color=#FF6D00

enter long when crossover(fast, slow) as "Long", stop=close - risk if stopAtr > 0 else None
enter short when crossunder(fast, slow) and shorts as "Short",
    stop=close + risk if stopAtr > 0 else None
exit long when crossunder(fast, slow)
exit short when crossover(fast, slow)
`,
	),
	script(
		'strategy-rsi',
		'RSI Reversion',
		'strategy',
		`
strategy(
    "RSI Reversion",
    overlay=False,
    short="RSI Rev",
    capital=10000,
    size=100,
    commission=0.05,
    precision=2,
)

length: int = input(14, min=2, max=200)
oversold = input(30.0, min=1, max=50)
overbought = input(70.0, min=50, max=99)
exitLevel = input(55.0, min=1, max=99, label="Exit level")
stopPercent = input(3.0, min=0, max=50, step=0.1, label="Stop (%, 0 = none)")

value = rsi(close, length)

show value as "RSI", color=#7E57C2
level overbought, color=gray, style=dashed
level oversold, color=gray, style=dashed

enter long when crossover(value, oversold) as "Long",
    stop=close * (1 - stopPercent / 100) if stopPercent > 0 else None
exit long when value > exitLevel or crossunder(value, overbought)
`,
	),
	script(
		'strategy-bollinger',
		'Bollinger Reversion',
		'strategy',
		`
strategy(
    "Bollinger Reversion",
    overlay=True,
    short="BB Rev",
    capital=10000,
    size=100,
    commission=0.05,
)

length: int = input(20, min=2, max=200)
mult = input(2.0, min=0.1, max=10, step=0.1)
shorts = input(True, label="Trade short")

middle, upper, lower = bollinger(close, length, mult)

show upper as "Upper", color=#2962FF
show middle as "Basis", color=#FF6D00
show lower as "Lower", color=#2962FF
fill upper to lower, color=#2962FF14

enter long when crossunder(close, lower) as "Long", target=middle
enter short when crossover(close, upper) and shorts as "Short", target=middle
exit long when close > upper
exit short when close < lower
`,
	),
	script(
		'strategy-donchian',
		'Donchian Breakout',
		'strategy',
		`
strategy(
    "Donchian Breakout",
    overlay=True,
    short="Donchian",
    capital=10000,
    size=100,
    commission=0.05,
)

entryLength: int = input(20, min=2, max=300, label="Entry channel")
exitLength: int = input(10, min=2, max=300, label="Exit channel")
shorts = input(True, label="Trade short")

top = highest(high, entryLength).prev
bottom = lowest(low, entryLength).prev
exitTop = highest(high, exitLength).prev
exitBottom = lowest(low, exitLength).prev

show top as "Entry high", color=#26A69A
show bottom as "Entry low", color=#EF5350

enter long when close > top as "Long"
enter short when close < bottom and shorts as "Short"
exit long when close < exitBottom
exit short when close > exitTop
`,
	),
	script(
		'strategy-supertrend',
		'Supertrend Follower',
		'strategy',
		`
strategy(
    "Supertrend Follower",
    overlay=True,
    short="ST",
    capital=10000,
    size=100,
    commission=0.05,
)

factor = input(3.0, min=0.1, max=20, step=0.1)
length: int = input(10, min=1, max=200)
shorts = input(True, label="Trade short")

line, direction = supertrend(factor, length)
up = line if direction < 0 else None
down = None if direction < 0 else line

show up as "Up", color=#26A69A, width=2
show down as "Down", color=#EF5350, width=2

enter long when direction < 0 and direction.prev >= 0 as "Long"
enter short when direction > 0 and direction.prev <= 0 and shorts as "Short"
exit long when direction > 0
exit short when direction < 0
`,
	),
	script(
		'strategy-mtf-trend',
		'Multi-Timeframe Trend',
		'strategy',
		`
strategy(
    "Multi-Timeframe Trend",
    overlay=True,
    short="MTF Trend",
    capital=10000,
    size=100,
    commission=0.05,
)

tf = input(
    "4H",
    options=["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"],
    label="Trend timeframe",
)
trendLength: int = input(50, min=2, max=400, label="Trend EMA")
fastLength: int = input(9, min=1, max=200)
slowLength: int = input(21, min=2, max=400)
stopAtr = input(2.0, min=0, max=20, step=0.1, label="Stop (ATR multiple, 0 = none)")

trend = on tf: ema(close, trendLength)
fast = ema(close, fastLength)
slow = ema(close, slowLength)
risk = atr(14) * stopAtr

show trend as "Trend", color=#AB47BC, width=2, style=step
show fast as "Fast", color=#2962FF
show slow as "Slow", color=#FF6D00

enter long when crossover(fast, slow) and close > trend as "Long",
    stop=close - risk if stopAtr > 0 else None
exit long when crossunder(fast, slow) or close < trend
`,
	),
	script(
		'strategy-pullback-limit',
		'Pullback Limit Entry',
		'strategy',
		`
strategy(
    "Pullback Limit Entry",
    overlay=True,
    short="Pullback",
    capital=10000,
    size=100,
    commission=0.05,
)

fastLength: int = input(20, min=2, max=200)
slowLength: int = input(50, min=3, max=400)
pullback = input(0.5, min=0, max=10, step=0.1, label="Pullback (ATR multiple)")
stopAtr = input(1.5, min=0.1, max=20, step=0.1, label="Stop (ATR multiple)")
targetAtr = input(3.0, min=0.1, max=40, step=0.1, label="Target (ATR multiple)")
patience: int = input(3, min=1, max=50, label="Order lifetime (bars)")

fast = ema(close, fastLength)
slow = ema(close, slowLength)
range = atr(14)
dip = close - range * pullback

show fast as "Fast", color=#2962FF
show slow as "Slow", color=#FF6D00

enter long when fast > slow and close < fast as "Dip",
    limit=dip,
    expire=patience,
    stop=dip - range * stopAtr,
    target=dip + range * targetAtr
cancel long when crossunder(fast, slow)
exit long when crossunder(fast, slow)
`,
	),
	script(
		'strategy-breakout-stop',
		'Breakout Stop Entry',
		'strategy',
		`
strategy(
    "Breakout Stop Entry",
    overlay=True,
    short="Breakout",
    capital=10000,
    size=100,
    commission=0.05,
)

length: int = input(20, min=2, max=300, label="Breakout channel")
trendLength: int = input(100, min=2, max=400, label="Trend EMA")
stopAtr = input(2.0, min=0.1, max=20, step=0.1, label="Stop (ATR multiple)")
shorts = input(True, label="Trade short")

trend = ema(close, trendLength)
top = highest(high, length)
bottom = lowest(low, length)
range = atr(14)

show top as "Channel high", color=#26A69A
show bottom as "Channel low", color=#EF5350
show trend as "Trend", color=#AB47BC, width=2

enter long when close > trend as "Long", trigger=top, stop=top - range * stopAtr
enter short when close < trend and shorts as "Short",
    trigger=bottom,
    stop=bottom + range * stopAtr
exit long when close < trend
exit short when close > trend
`,
	),
]
