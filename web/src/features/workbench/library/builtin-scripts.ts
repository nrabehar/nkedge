export type BuiltinScript = {
	id: string
	name: string
	category: 'trend' | 'momentum' | 'volatility' | 'volume' | 'timeframe' | 'strategy'
	source: string
}

const script = (
	id: string,
	name: string,
	category: BuiltinScript['category'],
	source: string,
): BuiltinScript => ({ id: `builtin:${id}`, name, category, source: `${source.trim()}\n` })

export const BUILTIN_SCRIPTS: readonly BuiltinScript[] = [
	script(
		'sma',
		'Moving Average (SMA)',
		'trend',
		`
indicator "Moving Average" { overlay: true, short: "SMA" }

param length: int = 20 { min: 1, max: 500 }
param src: source = close

show sma(src, length) as "SMA" { color: #2962FF, width: 2 }
`,
	),
	script(
		'ema',
		'Moving Average (EMA)',
		'trend',
		`
indicator "Exponential Moving Average" { overlay: true, short: "EMA" }

param length: int = 20 { min: 1, max: 500 }
param src: source = close

show ema(src, length) as "EMA" { color: #FF6D00, width: 2 }
`,
	),
	script(
		'hma',
		'Hull Moving Average',
		'trend',
		`
indicator "Hull Moving Average" { overlay: true, short: "HMA" }

param length: int = 21 { min: 2, max: 500 }
param src: source = close

show hma(src, length) as "HMA" { color: #AB47BC, width: 2 }
`,
	),
	script(
		'bollinger',
		'Bollinger Bands',
		'volatility',
		`
indicator "Bollinger Bands" { overlay: true, short: "BB" }

param length: int = 20 { min: 1, max: 500 }
param mult = 2.0 { min: 0.1, max: 10, step: 0.1 }
param src: source = close

let (basis, upper, lower) = bollinger(src, length, mult)

show basis as "Basis" { color: #FF6D00 }
show upper as "Upper" { color: #2962FF }
show lower as "Lower" { color: #2962FF }
fill upper to lower { color: #2962FF1A }
`,
	),
	script(
		'keltner',
		'Keltner Channels',
		'volatility',
		`
indicator "Keltner Channels" { overlay: true, short: "KC" }

param length: int = 20 { min: 1, max: 500 }
param range: int = 10 { min: 1, max: 500 }
param mult = 2.0 { min: 0.1, max: 10, step: 0.1 }

let basis = ema(close, length)
let width = atr(range) * mult

show basis as "Basis" { color: #2962FF }
show basis + width as "Upper" { color: #2962FF }
show basis - width as "Lower" { color: #2962FF }
fill basis + width to basis - width { color: #2962FF14 }
`,
	),
	script(
		'donchian',
		'Donchian Channels',
		'volatility',
		`
indicator "Donchian Channels" { overlay: true, short: "DC" }

param length: int = 20 { min: 1, max: 500 }

let upper = highest(high, length)
let lower = lowest(low, length)
let basis = avg(upper, lower)

show upper as "Upper" { color: #2962FF }
show lower as "Lower" { color: #2962FF }
show basis as "Basis" { color: #FF6D00 }
fill upper to lower { color: #2962FF14 }
`,
	),
	script(
		'ichimoku',
		'Ichimoku Cloud',
		'trend',
		`
indicator "Ichimoku Cloud" { overlay: true, short: "Ichi" }

param conversion: int = 9 { min: 1, max: 200 }
param base: int = 26 { min: 1, max: 200 }
param span: int = 52 { min: 1, max: 400 }
param shift: int = 26 { min: 1, max: 200 }

let tenkan = avg(highest(high, conversion), lowest(low, conversion))
let kijun = avg(highest(high, base), lowest(low, base))
let spanA = avg(tenkan, kijun)
let spanB = avg(highest(high, span), lowest(low, span))
let cloudA = spanA.prev(shift - 1)
let cloudB = spanB.prev(shift - 1)

show tenkan as "Conversion" { color: #2962FF }
show kijun as "Base" { color: #B71C1C }
show close as "Lagging" { color: #43A047, offset: 1 - shift }
show cloudA as "Span A" { color: #A5D6A7 }
show cloudB as "Span B" { color: #FAA1A4 }
fill cloudA to cloudB { color: if cloudA >= cloudB { #43A04733 } else { #F2364533 } }
`,
	),
	script(
		'supertrend',
		'Supertrend',
		'trend',
		`
indicator "Supertrend" { overlay: true, short: "ST" }

param factor = 3.0 { min: 0.1, max: 20, step: 0.1 }
param length: int = 10 { min: 1, max: 200 }

let (line, direction) = supertrend(factor, length)
let up = if direction < 0 { line } else { none }
let down = if direction < 0 { none } else { line }

show up as "Up" { color: #26A69A, width: 2 }
show down as "Down" { color: #EF5350, width: 2 }
fill up to mid { color: #26A69A1A }
fill down to mid { color: #EF53501A }
mark when direction < 0 && direction.prev > 0 { shape: arrowUp, place: below, color: #26A69A, text: "Buy" }
mark when direction > 0 && direction.prev < 0 { shape: arrowDown, place: above, color: #EF5350, text: "Sell" }
`,
	),
	script(
		'vwap',
		'VWAP',
		'volume',
		`
indicator "Volume Weighted Average Price" { overlay: true, short: "VWAP" }

param src: source = typical

show vwap(src) as "VWAP" { color: #FF6D00, width: 2 }
`,
	),
	script(
		'rsi',
		'Relative Strength Index',
		'momentum',
		`
indicator "Relative Strength Index" { overlay: false, short: "RSI", precision: 2 }

param length: int = 14 { min: 1, max: 200 }
param src: source = close
param upper = 70.0
param lower = 30.0

let value = rsi(src, length)

show value as "RSI" { color: #7E57C2 }
level upper as "Overbought" { color: gray, style: dashed }
level 50 as "Middle" { color: gray, style: dotted }
level lower as "Oversold" { color: gray, style: dashed }
fill value to 50 { color: #7E57C21A }
`,
	),
	script(
		'macd',
		'MACD',
		'momentum',
		`
indicator "MACD" { overlay: false, short: "MACD", precision: 4 }

param fast: int = 12 { min: 1, max: 200 }
param slow: int = 26 { min: 1, max: 400 }
param smooth: int = 9 { min: 1, max: 200 }
param src: source = close

let (line, signal, histogram) = macd(src, fast, slow, smooth)

show histogram as "Histogram" { style: columns, color: if histogram >= 0 { #26A69A } else { #EF5350 } }
show line as "MACD" { color: #2962FF }
show signal as "Signal" { color: #FF6D00 }
level 0 { color: gray, style: dotted }
`,
	),
	script(
		'stochastic',
		'Stochastic',
		'momentum',
		`
indicator "Stochastic" { overlay: false, short: "Stoch", precision: 2 }

param length: int = 14 { min: 1, max: 200 }
param smooth: int = 3 { min: 1, max: 50 }

let k = sma(stoch(close, high, low, length), smooth)
let d = sma(k, smooth)

show k as "%K" { color: #2962FF }
show d as "%D" { color: #FF6D00 }
level 80 { color: gray, style: dashed }
level 20 { color: gray, style: dashed }
`,
	),
	script(
		'cci',
		'Commodity Channel Index',
		'momentum',
		`
indicator "Commodity Channel Index" { overlay: false, short: "CCI", precision: 2 }

param length: int = 20 { min: 1, max: 200 }

show cci(typical, length) as "CCI" { color: #2962FF }
level 100 { color: gray, style: dashed }
level 0 { color: gray, style: dotted }
level -100 { color: gray, style: dashed }
`,
	),
	script(
		'atr',
		'Average True Range',
		'volatility',
		`
indicator "Average True Range" { overlay: false, short: "ATR", precision: 4 }

param length: int = 14 { min: 1, max: 200 }

show atr(length) as "ATR" { color: #B71C1C }
`,
	),
	script(
		'obv',
		'On-Balance Volume',
		'volume',
		`
indicator "On-Balance Volume" { overlay: false, short: "OBV", precision: 0 }

show obv() as "OBV" { color: #2962FF }
`,
	),
	script(
		'mfi',
		'Money Flow Index',
		'volume',
		`
indicator "Money Flow Index" { overlay: false, short: "MFI", precision: 2 }

param length: int = 14 { min: 1, max: 200 }

show mfi(typical, length, volume) as "MFI" { color: #7E57C2 }
level 80 { color: gray, style: dashed }
level 20 { color: gray, style: dashed }
`,
	),
	script(
		'mtf-ma',
		'Multi-Timeframe Moving Average',
		'timeframe',
		`
indicator "Multi-Timeframe Moving Average" { overlay: true, short: "MTF MA" }

param tf = "1D" { options: ["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"], label: "Timeframe" }
param length: int = 20 { min: 1, max: 500 }
param mode = "Confirmed" { options: ["Confirmed", "Live"] }

let closed = on tf { ema(close, length) }
let developing = on tf live { ema(close, length) }
let value = if mode == "Live" { developing } else { closed }

show value as "MA" { color: #FF6D00, width: 2, style: step }
`,
	),
	script(
		'mtf-levels',
		'Higher Timeframe High / Low',
		'timeframe',
		`
indicator "Higher Timeframe High / Low" { overlay: true, short: "HTF H/L" }

param tf = "1D" { options: ["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"], label: "Timeframe" }

let (top, bottom) = on tf { (high, low) }

show top as "High" { color: #26A69A, style: step }
show bottom as "Low" { color: #EF5350, style: step }
fill top to bottom { color: #787B861A }
`,
	),
	script(
		'mtf-rsi',
		'Multi-Timeframe RSI',
		'timeframe',
		`
indicator "Multi-Timeframe RSI" { overlay: false, short: "MTF RSI", precision: 2 }

param tf = "1H" { options: ["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"], label: "Timeframe" }
param length: int = 14 { min: 1, max: 200 }

let value = on tf { rsi(close, length) }

show value as "RSI" { color: #7E57C2, style: step }
level 70 { color: gray, style: dashed }
level 50 { color: gray, style: dotted }
level 30 { color: gray, style: dashed }
`,
	),
	script(
		'mtf-trend',
		'Higher Timeframe Trend',
		'timeframe',
		`
indicator "Higher Timeframe Trend" { overlay: true, short: "HTF Trend" }

param tf = "4H" { options: ["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"], label: "Timeframe" }
param fastLength: int = 20 { min: 1, max: 200 }
param slowLength: int = 50 { min: 2, max: 400 }

let (fast, slow) = on tf { (ema(close, fastLength), ema(close, slowLength)) }
let rising = fast > slow

show fast as "Fast" { color: #2962FF, width: 2, style: step }
show slow as "Slow" { color: #FF6D00, width: 2, style: step }
shade when rising { color: green.alpha(0.06) }
shade when !rising { color: red.alpha(0.06) }
`,
	),
	script(
		'strategy-ma-cross',
		'Moving Average Cross',
		'strategy',
		`
strategy "Moving Average Cross" { overlay: true, short: "MA Cross", capital: 10000, size: 100, commission: 0.05 }

param fastLength: int = 9 { min: 1, max: 200 }
param slowLength: int = 21 { min: 2, max: 400 }
param stopAtr = 2.0 { min: 0, max: 20, step: 0.1, label: "Stop (ATR multiple, 0 = none)" }
param shorts = false { label: "Trade short" }

let fast = ema(close, fastLength)
let slow = ema(close, slowLength)
let risk = atr(14) * stopAtr

show fast as "Fast" { color: #2962FF }
show slow as "Slow" { color: #FF6D00 }

enter long when crossover(fast, slow) as "Long" { stop: if stopAtr > 0 { close - risk } else { none } }
enter short when crossunder(fast, slow) && shorts as "Short" { stop: if stopAtr > 0 { close + risk } else { none } }
exit long when crossunder(fast, slow)
exit short when crossover(fast, slow)
`,
	),
	script(
		'strategy-rsi',
		'RSI Reversion',
		'strategy',
		`
strategy "RSI Reversion" { overlay: false, short: "RSI Rev", capital: 10000, size: 100, commission: 0.05, precision: 2 }

param length: int = 14 { min: 2, max: 200 }
param oversold = 30.0 { min: 1, max: 50 }
param overbought = 70.0 { min: 50, max: 99 }
param exitLevel = 55.0 { min: 1, max: 99, label: "Exit level" }
param stopPercent = 3.0 { min: 0, max: 50, step: 0.1, label: "Stop (%, 0 = none)" }

let value = rsi(close, length)

show value as "RSI" { color: #7E57C2 }
level overbought { color: gray, style: dashed }
level oversold { color: gray, style: dashed }

enter long when crossover(value, oversold) as "Long" { stop: if stopPercent > 0 { close * (1 - stopPercent / 100) } else { none } }
exit long when value > exitLevel || crossunder(value, overbought)
`,
	),
	script(
		'strategy-bollinger',
		'Bollinger Reversion',
		'strategy',
		`
strategy "Bollinger Reversion" { overlay: true, short: "BB Rev", capital: 10000, size: 100, commission: 0.05 }

param length: int = 20 { min: 2, max: 200 }
param mult = 2.0 { min: 0.1, max: 10, step: 0.1 }
param shorts = true { label: "Trade short" }

let (middle, upper, lower) = bollinger(close, length, mult)

show upper as "Upper" { color: #2962FF }
show middle as "Basis" { color: #FF6D00 }
show lower as "Lower" { color: #2962FF }
fill upper to lower { color: #2962FF14 }

enter long when crossunder(close, lower) as "Long" { target: middle }
enter short when crossover(close, upper) && shorts as "Short" { target: middle }
exit long when close > upper
exit short when close < lower
`,
	),
	script(
		'strategy-donchian',
		'Donchian Breakout',
		'strategy',
		`
strategy "Donchian Breakout" { overlay: true, short: "Donchian", capital: 10000, size: 100, commission: 0.05 }

param entryLength: int = 20 { min: 2, max: 300, label: "Entry channel" }
param exitLength: int = 10 { min: 2, max: 300, label: "Exit channel" }
param shorts = true { label: "Trade short" }

let top = highest(high, entryLength).prev
let bottom = lowest(low, entryLength).prev
let exitTop = highest(high, exitLength).prev
let exitBottom = lowest(low, exitLength).prev

show top as "Entry high" { color: #26A69A }
show bottom as "Entry low" { color: #EF5350 }

enter long when close > top as "Long"
enter short when close < bottom && shorts as "Short"
exit long when close < exitBottom
exit short when close > exitTop
`,
	),
	script(
		'strategy-supertrend',
		'Supertrend Follower',
		'strategy',
		`
strategy "Supertrend Follower" { overlay: true, short: "ST", capital: 10000, size: 100, commission: 0.05 }

param factor = 3.0 { min: 0.1, max: 20, step: 0.1 }
param length: int = 10 { min: 1, max: 200 }
param shorts = true { label: "Trade short" }

let (line, direction) = supertrend(factor, length)
let up = if direction < 0 { line } else { none }
let down = if direction < 0 { none } else { line }

show up as "Up" { color: #26A69A, width: 2 }
show down as "Down" { color: #EF5350, width: 2 }

enter long when direction < 0 && direction.prev >= 0 as "Long"
enter short when direction > 0 && direction.prev <= 0 && shorts as "Short"
exit long when direction > 0
exit short when direction < 0
`,
	),
	script(
		'strategy-mtf-trend',
		'Multi-Timeframe Trend',
		'strategy',
		`
strategy "Multi-Timeframe Trend" { overlay: true, short: "MTF Trend", capital: 10000, size: 100, commission: 0.05 }

param tf = "4H" { options: ["5m", "15m", "30m", "1H", "4H", "1D", "1W", "1M"], label: "Trend timeframe" }
param trendLength: int = 50 { min: 2, max: 400, label: "Trend EMA" }
param fastLength: int = 9 { min: 1, max: 200 }
param slowLength: int = 21 { min: 2, max: 400 }
param stopAtr = 2.0 { min: 0, max: 20, step: 0.1, label: "Stop (ATR multiple, 0 = none)" }

let trend = on tf { ema(close, trendLength) }
let fast = ema(close, fastLength)
let slow = ema(close, slowLength)
let risk = atr(14) * stopAtr

show trend as "Trend" { color: #AB47BC, width: 2, style: step }
show fast as "Fast" { color: #2962FF }
show slow as "Slow" { color: #FF6D00 }

enter long when crossover(fast, slow) && close > trend as "Long" { stop: if stopAtr > 0 { close - risk } else { none } }
exit long when crossunder(fast, slow) || close < trend
`,
	),
	script(
		'strategy-pullback-limit',
		'Pullback Limit Entry',
		'strategy',
		`
strategy "Pullback Limit Entry" { overlay: true, short: "Pullback", capital: 10000, size: 100, commission: 0.05 }

param fastLength: int = 20 { min: 2, max: 200 }
param slowLength: int = 50 { min: 3, max: 400 }
param pullback = 0.5 { min: 0, max: 10, step: 0.1, label: "Pullback (ATR multiple)" }
param stopAtr = 1.5 { min: 0.1, max: 20, step: 0.1, label: "Stop (ATR multiple)" }
param targetAtr = 3.0 { min: 0.1, max: 40, step: 0.1, label: "Target (ATR multiple)" }
param patience: int = 3 { min: 1, max: 50, label: "Order lifetime (bars)" }

let fast = ema(close, fastLength)
let slow = ema(close, slowLength)
let range = atr(14)
let dip = close - range * pullback

show fast as "Fast" { color: #2962FF }
show slow as "Slow" { color: #FF6D00 }

enter long when fast > slow && close < fast as "Dip" { limit: dip, expire: patience, stop: dip - range * stopAtr, target: dip + range * targetAtr }
cancel long when crossunder(fast, slow)
exit long when crossunder(fast, slow)
`,
	),
	script(
		'strategy-breakout-stop',
		'Breakout Stop Entry',
		'strategy',
		`
strategy "Breakout Stop Entry" { overlay: true, short: "Breakout", capital: 10000, size: 100, commission: 0.05 }

param length: int = 20 { min: 2, max: 300, label: "Breakout channel" }
param trendLength: int = 100 { min: 2, max: 400, label: "Trend EMA" }
param stopAtr = 2.0 { min: 0.1, max: 20, step: 0.1, label: "Stop (ATR multiple)" }
param shorts = true { label: "Trade short" }

let trend = ema(close, trendLength)
let top = highest(high, length)
let bottom = lowest(low, length)
let range = atr(14)

show top as "Channel high" { color: #26A69A }
show bottom as "Channel low" { color: #EF5350 }
show trend as "Trend" { color: #AB47BC, width: 2 }

enter long when close > trend as "Long" { trigger: top, stop: top - range * stopAtr }
enter short when close < trend && shorts as "Short" { trigger: bottom, stop: bottom + range * stopAtr }
exit long when close < trend
exit short when close > trend
`,
	),
]
export const findBuiltin = (id: string): BuiltinScript | undefined =>
	BUILTIN_SCRIPTS.find((item) => item.id === id)
