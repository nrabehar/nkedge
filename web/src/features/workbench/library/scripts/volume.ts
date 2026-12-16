import { script } from './define'
import type { BuiltinScript } from './define'

export const VOLUME_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'vwap',
		'VWAP',
		'volume',
		`
indicator("Volume Weighted Average Price", overlay=True, short="VWAP")

src: source = input(typical)

show vwap(src) as "VWAP", color=#FF6D00, width=2
`,
	),
	script(
		'obv',
		'On-Balance Volume',
		'volume',
		`
indicator("On-Balance Volume", overlay=False, short="OBV", precision=0)

show obv() as "OBV", color=#2962FF
`,
	),
	script(
		'mfi',
		'Money Flow Index',
		'volume',
		`
indicator("Money Flow Index", overlay=False, short="MFI", precision=2)

length: int = input(14, min=1, max=200)

show mfi(typical, length, volume) as "MFI", color=#7E57C2
level 80, color=gray, style=dashed
level 20, color=gray, style=dashed
`,
	),
	script(
		'cmf',
		'Chaikin Money Flow',
		'volume',
		`
indicator("Chaikin Money Flow", overlay=False, short="CMF", precision=3)

length: int = input(20, min=1, max=200)

flow = ((close - low) - (high - close)) / (high - low) * volume

show sma(flow, length) / sma(volume, length) as "CMF", style=columns, color=#26A69A99
level 0, color=gray, style=dotted
`,
	),
	script(
		'accdist',
		'Accumulation / Distribution',
		'volume',
		`
indicator("Accumulation / Distribution", overlay=False, short="A/D", precision=0)

flow = ((close - low) - (high - close)) / (high - low) * volume

show running(flow) as "A/D", color=#26A69A
`,
	),
	script(
		'volume-oscillator',
		'Volume Oscillator',
		'volume',
		`
indicator("Volume Oscillator", overlay=False, short="VO", precision=2)

fast: int = input(5, min=1, max=100)
slow: int = input(10, min=2, max=200)

slowAverage = ema(volume, slow)

show (ema(volume, fast) - slowAverage) / slowAverage * 100 as "Oscillator", style=columns, color=#2962FF99
level 0, color=gray, style=dotted
`,
	),
	script(
		'force-index',
		'Force Index',
		'volume',
		`
indicator("Force Index", overlay=False, short="FI", precision=0)

length: int = input(13, min=1, max=200)

show ema(change(close) * volume, length) as "Force", style=columns, color=#42A5F5
level 0, color=gray, style=dotted
`,
	),
]
