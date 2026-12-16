import { script } from './define'
import type { BuiltinScript } from './define'

export const TREND_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'sma',
		'Moving Average (SMA)',
		'trend',
		`
indicator("Moving Average", overlay=True, short="SMA")

length: int = input(20, min=1, max=500)
src: source = input(close)

average = sma(src, length)

show average as "SMA", color=#2962FF, width=2

alert when crossover(src, average) as "Price crossed above the SMA"
alert when crossunder(src, average) as "Price crossed below the SMA"
`,
	),
	script(
		'ema',
		'Moving Average (EMA)',
		'trend',
		`
indicator("Exponential Moving Average", overlay=True, short="EMA")

length: int = input(20, min=1, max=500)
src: source = input(close)

average = ema(src, length)

show average as "EMA", color=#FF6D00, width=2

alert when crossover(src, average) as "Price crossed above the EMA"
alert when crossunder(src, average) as "Price crossed below the EMA"
`,
	),
	script(
		'hma',
		'Hull Moving Average',
		'trend',
		`
indicator("Hull Moving Average", overlay=True, short="HMA")

length: int = input(21, min=2, max=500)
src: source = input(close)

show hma(src, length) as "HMA", color=#AB47BC, width=2
`,
	),
	script(
		'ichimoku',
		'Ichimoku Cloud',
		'trend',
		`
indicator("Ichimoku Cloud", overlay=True, short="Ichi")

conversion: int = input(9, min=1, max=200)
base: int = input(26, min=1, max=200)
span: int = input(52, min=1, max=400)
shift: int = input(26, min=1, max=200)

tenkan = avg(highest(high, conversion), lowest(low, conversion))
kijun = avg(highest(high, base), lowest(low, base))
spanA = avg(tenkan, kijun)
spanB = avg(highest(high, span), lowest(low, span))
cloudA = spanA.prev(shift - 1)
cloudB = spanB.prev(shift - 1)

show tenkan as "Conversion", color=#2962FF
show kijun as "Base", color=#B71C1C
show close as "Lagging", color=#43A047, offset=1 - shift
show cloudA as "Span A", color=#A5D6A7
show cloudB as "Span B", color=#FAA1A4
fill cloudA to cloudB, color=#43A04733 if cloudA >= cloudB else #F2364533
`,
	),
	script(
		'supertrend',
		'Supertrend',
		'trend',
		`
indicator("Supertrend", overlay=True, short="ST")

factor = input(3.0, min=0.1, max=20, step=0.1)
length: int = input(10, min=1, max=200)

line, direction = supertrend(factor, length)
up = line if direction < 0 else None
down = None if direction < 0 else line

show up as "Up", color=#26A69A, width=2
show down as "Down", color=#EF5350, width=2
fill up to mid, color=#26A69A1A
fill down to mid, color=#EF53501A
mark when direction < 0 and direction.prev > 0,
    shape=arrowUp,
    place=below,
    color=#26A69A,
    text="Buy"
mark when direction > 0 and direction.prev < 0,
    shape=arrowDown,
    place=above,
    color=#EF5350,
    text="Sell"
`,
	),
	script(
		'dema',
		'Double Exponential MA',
		'trend',
		`
indicator("Double Exponential Moving Average", overlay=True, short="DEMA")

length: int = input(20, min=1, max=500)
src: source = input(close)

first = ema(src, length)
second = ema(first, length)

show 2 * first - second as "DEMA", color=#00BCD4, width=2
`,
	),
	script(
		'tema',
		'Triple Exponential MA',
		'trend',
		`
indicator("Triple Exponential Moving Average", overlay=True, short="TEMA")

length: int = input(20, min=1, max=500)
src: source = input(close)

first = ema(src, length)
second = ema(first, length)
third = ema(second, length)

show 3 * first - 3 * second + third as "TEMA", color=#8BC34A, width=2
`,
	),
	script(
		'linreg-channel',
		'Linear Regression Channel',
		'trend',
		`
indicator("Linear Regression Channel", overlay=True, short="LRC")

length: int = input(100, min=2, max=1000)
mult = input(2.0, min=0.1, max=10, step=0.1)
src: source = input(close)

middle = linreg(src, length)
spread = stdev(src, length) * mult

show middle as "Regression", color=#FF6D00
show middle + spread as "Upper", color=#2962FF
show middle - spread as "Lower", color=#2962FF
fill middle + spread to middle - spread, color=#2962FF14
`,
	),
	script(
		'envelope',
		'Moving Average Envelope',
		'trend',
		`
indicator("Moving Average Envelope", overlay=True, short="Env")

length: int = input(20, min=1, max=500)
percent = input(2.5, min=0.1, max=50, step=0.1)
src: source = input(close)

basis = sma(src, length)
band = basis * percent / 100

show basis as "Basis", color=#FF6D00
show basis + band as "Upper", color=#2962FF
show basis - band as "Lower", color=#2962FF
fill basis + band to basis - band, color=#2962FF14
`,
	),
	script(
		'swings',
		'Swing Highs and Lows',
		'trend',
		`
indicator("Swing Highs and Lows", overlay=True, short="Swings")

left: int = input(5, min=1, max=50)
right: int = input(5, min=1, max=50)

show pivotHigh(high, left, right) as "Swing high", style=dots, color=#EF5350, width=4, offset=-right
show pivotLow(low, left, right) as "Swing low", style=dots, color=#26A69A, width=4, offset=-right
`,
	),
	script(
		'psar',
		'Parabolic SAR',
		'trend',
		`
indicator("Parabolic SAR", overlay=True, short="SAR")

start = input(0.02, min=0.001, max=1, step=0.001)
increment = input(0.02, min=0.001, max=1, step=0.001)
maximum = input(0.2, min=0.01, max=1, step=0.01)

show psar(start, increment, maximum) as "SAR", style=dots, color=#2962FF, width=2
`,
	),
]
