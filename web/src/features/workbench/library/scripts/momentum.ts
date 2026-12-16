import { script } from './define'
import type { BuiltinScript } from './define'

export const MOMENTUM_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'rsi',
		'Relative Strength Index',
		'momentum',
		`
indicator("Relative Strength Index", overlay=False, short="RSI", precision=2)

length: int = input(14, min=1, max=200)
src: source = input(close)
upper = input(70.0)
lower = input(30.0)

value = rsi(src, length)

show value as "RSI", color=#7E57C2
level upper as "Overbought", color=gray, style=dashed
level 50 as "Middle", color=gray, style=dotted
level lower as "Oversold", color=gray, style=dashed
fill value to 50, color=#7E57C21A

alert when crossover(value, upper) as "RSI entered overbought", message="RSI " + fmt(value, "0.0") + " moved above " + fmt(upper, "0")
alert when crossunder(value, lower) as "RSI entered oversold", message="RSI " + fmt(value, "0.0") + " moved below " + fmt(lower, "0")
`,
	),
	script(
		'macd',
		'MACD',
		'momentum',
		`
indicator("MACD", overlay=False, short="MACD", precision=4)

fast: int = input(12, min=1, max=200)
slow: int = input(26, min=1, max=400)
smooth: int = input(9, min=1, max=200)
src: source = input(close)

line, signal, histogram = macd(src, fast, slow, smooth)

show histogram as "Histogram", style=columns, color=#26A69A if histogram >= 0 else #EF5350
show line as "MACD", color=#2962FF
show signal as "Signal", color=#FF6D00
level 0, color=gray, style=dotted

alert when crossover(line, signal) as "MACD crossed above its signal"
alert when crossunder(line, signal) as "MACD crossed below its signal"
`,
	),
	script(
		'stochastic',
		'Stochastic',
		'momentum',
		`
indicator("Stochastic", overlay=False, short="Stoch", precision=2)

length: int = input(14, min=1, max=200)
smooth: int = input(3, min=1, max=50)

k = sma(stoch(close, high, low, length), smooth)
d = sma(k, smooth)

show k as "%K", color=#2962FF
show d as "%D", color=#FF6D00
level 80, color=gray, style=dashed
level 20, color=gray, style=dashed
`,
	),
	script(
		'cci',
		'Commodity Channel Index',
		'momentum',
		`
indicator("Commodity Channel Index", overlay=False, short="CCI", precision=2)

length: int = input(20, min=1, max=200)

show cci(typical, length) as "CCI", color=#2962FF
level 100, color=gray, style=dashed
level 0, color=gray, style=dotted
level -100, color=gray, style=dashed
`,
	),
	script(
		'williams-r',
		'Williams %R',
		'momentum',
		`
indicator("Williams %R", overlay=False, short="%R", precision=2)

length: int = input(14, min=1, max=200)

top = highest(high, length)
bottom = lowest(low, length)
value = (close - top) / (top - bottom) * 100

show value as "%R", color=#7E57C2
level -20, color=gray, style=dashed
level -50, color=gray, style=dotted
level -80, color=gray, style=dashed
`,
	),
	script(
		'roc',
		'Rate of Change',
		'momentum',
		`
indicator("Rate of Change", overlay=False, short="ROC", precision=2)

length: int = input(9, min=1, max=200)
src: source = input(close)

show rate(src, length) as "ROC", color=#2962FF
level 0, color=gray, style=dotted
`,
	),
	script(
		'momentum',
		'Momentum',
		'momentum',
		`
indicator("Momentum", overlay=False, short="MOM", precision=4)

length: int = input(10, min=1, max=200)
src: source = input(close)

show change(src, length) as "Momentum", color=#FF6D00
level 0, color=gray, style=dotted
`,
	),
	script(
		'awesome',
		'Awesome Oscillator',
		'momentum',
		`
indicator("Awesome Oscillator", overlay=False, short="AO", precision=4)

fast: int = input(5, min=1, max=100)
slow: int = input(34, min=2, max=300)

value = sma(mid, fast) - sma(mid, slow)

show value as "AO", style=columns, color=#26A69A if value >= value.prev else #EF5350
level 0, color=gray, style=dotted
`,
	),
	script(
		'adx',
		'Average Directional Index',
		'momentum',
		`
indicator("Average Directional Index", overlay=False, short="ADX", precision=2)

length: int = input(14, min=1, max=200)

rise = change(high)
fall = -change(low)
plusMove = rise if (rise > fall and rise > 0) else 0
minusMove = fall if (fall > rise and fall > 0) else 0
trueRange = atr(length)
plusDI = 100 * wilder(plusMove, length) / trueRange
minusDI = 100 * wilder(minusMove, length) / trueRange
dx = 100 * abs(plusDI - minusDI) / (plusDI + minusDI)
adx = wilder(dx, length)

show adx as "ADX", color=#F23645, width=2
show plusDI as "+DI", color=#26A69A
show minusDI as "-DI", color=#EF5350
level 25, color=gray, style=dashed
`,
	),
	script(
		'trix',
		'TRIX',
		'momentum',
		`
indicator("TRIX", overlay=False, short="TRIX", precision=4)

length: int = input(15, min=1, max=200)
src: source = input(close)

first = ema(src, length)
second = ema(first, length)
third = ema(second, length)

show rate(third, 1) as "TRIX", color=#AB47BC
level 0, color=gray, style=dotted
`,
	),
	script(
		'ppo',
		'Percentage Price Oscillator',
		'momentum',
		`
indicator("Percentage Price Oscillator", overlay=False, short="PPO", precision=3)

fast: int = input(12, min=1, max=200)
slow: int = input(26, min=2, max=400)
smooth: int = input(9, min=1, max=100)
src: source = input(close)

slowAverage = ema(src, slow)
line = (ema(src, fast) - slowAverage) / slowAverage * 100
signal = ema(line, smooth)

show line as "PPO", color=#2962FF
show signal as "Signal", color=#FF6D00
show line - signal as "Histogram", style=columns, color=#26A69A66
level 0, color=gray, style=dotted
`,
	),
	script(
		'stoch-rsi',
		'Stochastic RSI',
		'momentum',
		`
indicator("Stochastic RSI", overlay=False, short="StochRSI", precision=2)

rsiLength: int = input(14, min=1, max=200)
length: int = input(14, min=1, max=200)
smooth: int = input(3, min=1, max=50)
src: source = input(close)

strength = rsi(src, rsiLength)
k = sma(stoch(strength, strength, strength, length), smooth)
d = sma(k, smooth)

show k as "%K", color=#2962FF
show d as "%D", color=#FF6D00
level 80, color=gray, style=dashed
level 20, color=gray, style=dashed
`,
	),
	script(
		'aroon',
		'Aroon',
		'momentum',
		`
indicator("Aroon", overlay=False, short="Aroon", precision=2)

length: int = input(25, min=2, max=200)

sinceHigh = barsSince(high == highest(high, length + 1))
sinceLow = barsSince(low == lowest(low, length + 1))

show 100 * (length - sinceHigh) / length as "Up", color=#26A69A
show 100 * (length - sinceLow) / length as "Down", color=#EF5350
level 70, color=gray, style=dashed
level 30, color=gray, style=dashed
`,
	),
	script(
		'elder-ray',
		'Elder Ray',
		'momentum',
		`
indicator("Elder Ray", overlay=False, short="Elder", precision=4)

length: int = input(13, min=1, max=200)

trend = ema(close, length)

show high - trend as "Bull power", style=columns, color=#26A69A99
show low - trend as "Bear power", style=columns, color=#EF535099
level 0, color=gray, style=dotted
`,
	),
	script(
		'coppock',
		'Coppock Curve',
		'momentum',
		`
indicator("Coppock Curve", overlay=False, short="Coppock", precision=3)

longRoc: int = input(14, min=1, max=100)
shortRoc: int = input(11, min=1, max=100)
length: int = input(10, min=1, max=100)
src: source = input(close)

show wma(rate(src, longRoc) + rate(src, shortRoc), length) as "Coppock", color=#26A69A
level 0, color=gray, style=dotted
`,
	),
	script(
		'vortex',
		'Vortex Indicator',
		'momentum',
		`
indicator("Vortex Indicator", overlay=False, short="VI", precision=3)

length: int = input(14, min=2, max=200)

up = abs(high - low.prev)
down = abs(low - high.prev)
travel = sma(atr(1), length)

show sma(up, length) / travel as "VI+", color=#26A69A
show sma(down, length) / travel as "VI-", color=#EF5350
level 1, color=gray, style=dotted
`,
	),
	script(
		'kst',
		'Know Sure Thing',
		'momentum',
		`
indicator("Know Sure Thing", overlay=False, short="KST", precision=3)

smooth: int = input(9, min=1, max=100)
src: source = input(close)

first = sma(rate(src, 10), 10)
second = sma(rate(src, 15), 10)
third = sma(rate(src, 20), 10)
fourth = sma(rate(src, 30), 15)
line = first + 2 * second + 3 * third + 4 * fourth

show line as "KST", color=#26A69A
show sma(line, smooth) as "Signal", color=#FF6D00
level 0, color=gray, style=dotted
`,
	),
	script(
		'tsi',
		'True Strength Index',
		'momentum',
		`
indicator("True Strength Index", overlay=False, short="TSI", precision=2)

longLength: int = input(25, min=2, max=200)
shortLength: int = input(13, min=1, max=100)
signalLength: int = input(13, min=1, max=100)
src: source = input(close)

move = change(src)
value = 100 * ema(ema(move, longLength), shortLength) / ema(ema(abs(move), longLength), shortLength)

show value as "TSI", color=#2962FF
show ema(value, signalLength) as "Signal", color=#FF6D00
level 0, color=gray, style=dotted
`,
	),
]
