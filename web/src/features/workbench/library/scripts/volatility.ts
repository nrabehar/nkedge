import { script } from './define'
import type { BuiltinScript } from './define'

export const VOLATILITY_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'bollinger',
		'Bollinger Bands',
		'volatility',
		`
indicator("Bollinger Bands", overlay=True, short="BB")

length: int = input(20, min=1, max=500)
mult = input(2.0, min=0.1, max=10, step=0.1)
src: source = input(close)

basis, upper, lower = bollinger(src, length, mult)

show basis as "Basis", color=#FF6D00
show upper as "Upper", color=#2962FF
show lower as "Lower", color=#2962FF
fill upper to lower, color=#2962FF1A

alert when crossover(src, upper) as "Price closed above the upper band"
alert when crossunder(src, lower) as "Price closed below the lower band"
`,
	),
	script(
		'keltner',
		'Keltner Channels',
		'volatility',
		`
indicator("Keltner Channels", overlay=True, short="KC")

length: int = input(20, min=1, max=500)
range: int = input(10, min=1, max=500)
mult = input(2.0, min=0.1, max=10, step=0.1)

basis = ema(close, length)
width = atr(range) * mult

show basis as "Basis", color=#2962FF
show basis + width as "Upper", color=#2962FF
show basis - width as "Lower", color=#2962FF
fill basis + width to basis - width, color=#2962FF14
`,
	),
	script(
		'donchian',
		'Donchian Channels',
		'volatility',
		`
indicator("Donchian Channels", overlay=True, short="DC")

length: int = input(20, min=1, max=500)

upper = highest(high, length)
lower = lowest(low, length)
basis = avg(upper, lower)

show upper as "Upper", color=#2962FF
show lower as "Lower", color=#2962FF
show basis as "Basis", color=#FF6D00
fill upper to lower, color=#2962FF14
`,
	),
	script(
		'atr',
		'Average True Range',
		'volatility',
		`
indicator("Average True Range", overlay=False, short="ATR", precision=4)

length: int = input(14, min=1, max=200)

show atr(length) as "ATR", color=#B71C1C
`,
	),
	script(
		'bb-percent',
		'Bollinger %B',
		'volatility',
		`
indicator("Bollinger %B", overlay=False, short="%B", precision=3)

length: int = input(20, min=1, max=500)
mult = input(2.0, min=0.1, max=10, step=0.1)
src: source = input(close)

basis, upper, lower = bollinger(src, length, mult)
percent = (src - lower) / (upper - lower)

show percent as "%B", color=#2962FF
level 1, color=gray, style=dashed
level 0.5, color=gray, style=dotted
level 0, color=gray, style=dashed
`,
	),
	script(
		'bb-width',
		'Bollinger Bandwidth',
		'volatility',
		`
indicator("Bollinger Bandwidth", overlay=False, short="BBW", precision=3)

length: int = input(20, min=1, max=500)
mult = input(2.0, min=0.1, max=10, step=0.1)
src: source = input(close)

basis, upper, lower = bollinger(src, length, mult)

show (upper - lower) / basis * 100 as "Bandwidth", color=#FF6D00
`,
	),
	script(
		'choppiness',
		'Choppiness Index',
		'volatility',
		`
indicator("Choppiness Index", overlay=False, short="CHOP", precision=2)

length: int = input(14, min=2, max=200)

travel = sma(atr(1), length) * length
span = highest(high, length) - lowest(low, length)

show 100 * log10(travel / span) / log10(length) as "CHOP", color=#2962FF
level 61.8, color=gray, style=dashed
level 38.2, color=gray, style=dashed
`,
	),
]
