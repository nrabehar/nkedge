import { script } from './define'
import type { BuiltinScript } from './define'

export const ANALYSIS_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'swing-levels',
		'Support and Resistance (Swings)',
		'levels',
		`
indicator("Support and Resistance (Swings)", overlay=True, short="S/R")

left: int = input(10, min=1, max=100)
right: int = input(10, min=1, max=100)

resistance = carry(pivotHigh(high, left, right))
support = carry(pivotLow(low, left, right))

show resistance as "Resistance", color=#EF5350, width=2
show support as "Support", color=#26A69A, width=2

alert when crossover(close, resistance) as "Price broke above resistance"
alert when crossunder(close, support) as "Price broke below support"
`,
	),
	script(
		'auto-fib',
		'Auto Fib Retracement',
		'levels',
		`
indicator("Auto Fib Retracement", overlay=True, short="Fib")

length: int = input(100, min=5, max=1000)

top = highest(high, length)
bottom = lowest(low, length)
span = top - bottom

show top as "100%", color=#787B86
show bottom + span * 0.786 as "78.6%", color=#9C27B0
show bottom + span * 0.618 as "61.8%", color=#FF9800
show bottom + span * 0.5 as "50%", color=#26A69A
show bottom + span * 0.382 as "38.2%", color=#2962FF
show bottom + span * 0.236 as "23.6%", color=#EF5350
show bottom as "0%", color=#787B86
`,
	),
	script(
		'range-levels',
		'Rolling High and Low Range',
		'levels',
		`
indicator("Rolling High and Low Range", overlay=True, short="Range")

length: int = input(50, min=2, max=1000)

top = highest(high, length)
bottom = lowest(low, length)

show top as "High", color=#EF5350
show bottom as "Low", color=#26A69A
show (top + bottom) / 2 as "Mid", color=#787B86
fill top to bottom, color=#2962FF14
`,
	),
	script(
		'stdev',
		'Standard Deviation',
		'statistics',
		`
indicator("Standard Deviation", overlay=False, short="StDev")

length: int = input(20, min=2, max=500)
src: source = input(close)

show stdev(src, length) as "StDev", color=#2962FF
`,
	),
	script(
		'zscore',
		'Z-Score',
		'statistics',
		`
indicator("Z-Score", overlay=False, short="Z", precision=2)

length: int = input(20, min=2, max=500)
src: source = input(close)

value = (src - sma(src, length)) / stdev(src, length)

show value as "Z-Score", color=#2962FF
level 2, color=gray, style=dashed
level 0, color=gray, style=dotted
level -2, color=gray, style=dashed
`,
	),
	script(
		'regression-slope',
		'Linear Regression Slope',
		'statistics',
		`
indicator("Linear Regression Slope", overlay=False, short="Slope")

length: int = input(20, min=2, max=500)
src: source = input(close)

value = linreg(src, length) - linreg(src, length, 1)

show value as "Slope", style=columns, color=#26A69A if value >= 0 else #EF5350
level 0, color=gray, style=dotted
`,
	),
	script(
		'historical-volatility',
		'Historical Volatility',
		'statistics',
		`
indicator("Historical Volatility", overlay=False, short="HV", precision=2)

length: int = input(20, min=2, max=500)
periods: int = input(252, min=1, max=10000)

returns = log(close / close.prev)

show stdev(returns, length) * sqrt(periods) * 100 as "HV %", color=#FF6D00
`,
	),
	script(
		'swing-structure',
		'Market Structure (Swing Breaks)',
		'structure',
		`
indicator("Market Structure (Swing Breaks)", overlay=True, short="Structure")

left: int = input(5, min=1, max=50)
right: int = input(5, min=1, max=50)

high_level = carry(pivotHigh(high, left, right))
low_level = carry(pivotLow(low, left, right))

show high_level as "Last swing high", color=#EF5350
show low_level as "Last swing low", color=#26A69A
show pivotHigh(high, left, right) as "Swing high", style=dots, color=#EF5350, width=4, offset=-right
show pivotLow(low, left, right) as "Swing low", style=dots, color=#26A69A, width=4, offset=-right

alert when crossover(close, high_level) as "Bullish break of structure"
alert when crossunder(close, low_level) as "Bearish break of structure"
`,
	),
	script(
		'range-expansion',
		'Range Expansion',
		'structure',
		`
indicator("Range Expansion", overlay=False, short="RE", precision=2)

length: int = input(14, min=2, max=500)

ratio = (high - low) / atr(length)

show ratio as "Range / ATR", style=columns, color=#26A69A if ratio >= 1 else #787B86
level 1, color=gray, style=dashed
`,
	),
	script(
		'breakout-channel',
		'Breakout Channel',
		'structure',
		`
indicator("Breakout Channel", overlay=True, short="Breakout")

length: int = input(20, min=2, max=500)

upper = highest(high, length).prev
lower = lowest(low, length).prev

show upper as "Breakout high", color=#26A69A
show lower as "Breakout low", color=#EF5350

alert when crossover(close, upper) as "Breakout above the channel"
alert when crossunder(close, lower) as "Breakout below the channel"
`,
	),
	script(
		'cycle-oscillator',
		'Cycle Oscillator',
		'cycles',
		`
indicator("Cycle Oscillator", overlay=False, short="Cycle", precision=4)

length: int = input(20, min=2, max=500)
src: source = input(close)

value = src - sma(src, length)

show value as "Cycle", color=#2962FF
level 0, color=gray, style=dotted
`,
	),
	script(
		'dpo',
		'Detrended Price Oscillator',
		'cycles',
		`
indicator("Detrended Price Oscillator", overlay=False, short="DPO", precision=4)

length: int = input(20, min=2, max=500)
src: source = input(close)

shift: int = input(11, min=1, max=250)

value = src.prev(shift) - sma(src, length)

show value as "DPO", color=#26A69A
level 0, color=gray, style=dotted
`,
	),
	script(
		'cycle-phase',
		'Cycle Phase (Stochastic of Cycle)',
		'cycles',
		`
indicator("Cycle Phase", overlay=False, short="Phase", precision=2)

length: int = input(20, min=2, max=500)
window: int = input(40, min=2, max=500)

cycle = close - sma(close, length)
low_cycle = lowest(cycle, window)
high_cycle = highest(cycle, window)
phase = (cycle - low_cycle) / (high_cycle - low_cycle) * 100

show phase as "Phase", color=#9C27B0
level 80, color=gray, style=dashed
level 20, color=gray, style=dashed
`,
	),
]
