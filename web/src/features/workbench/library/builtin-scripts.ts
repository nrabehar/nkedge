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
export const findBuiltin = (id: string): BuiltinScript | undefined =>
	BUILTIN_SCRIPTS.find((item) => item.id === id)
