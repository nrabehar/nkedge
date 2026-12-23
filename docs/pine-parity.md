# NkScript — Pine Script parity and data analysis

Status of NkScript against Pine Script v6. NkScript keeps its own vocabulary (no `ta.*`).

## Covered
- Indicators: moving averages (sma, ema, wma, hma, rma, vwma, swma, alma, dema, tema), rsi, macd, stoch, atr, cci, mfi, obv, adx/dmi, bollinger, keltner, donchian, ichimoku, psar, supertrend, vwap, cmo, tsi, wpr, cog, pivots, highest/lowest, crosses, rising/falling, barsSince.
- Data analysis: variance, stdev, median, mode, percentile, percentRank, correlation, covariance, beta, autocorrelation, skewness, kurtosis, zscore, slope, intercept, rsquared, momentum, roc, logReturn, range, normalize, sharpe, maxDrawdown, valueWhen.
- Language: user functions, records and methods, lists, maps, matrices, `let ... then` recurrences, multi-timeframe, sessions, calendar, text and color helpers.
- Outputs: series, levels, fills, background shading, bar coloring (`paintbar when cond { color }`), candle and bar plots (`candle (o, h, l, c)`), gradient fills (`fade`), marks, alerts, drawings (line, box, ellipse, note, `path` polylines, `cell` tables pinned to a corner), anchors with locks.
- Strategies: lockstep simulator, enter/exit/cancel, stop, target, trailing, breakeven, risk sizing, time exit, named exits, limit and trigger orders, pyramiding, leverage, position and account values, risk limits (allowed direction, drawdown, daily loss, loss streak, daily entries, margin call).

## Missing (to do, in order)
1. Outputs: bar plots with their own colors, line fills between drawn lines and log lines (`trace when cond as "Title" { message: ..., level: "warn" }`, listed in the data window) are covered.
2. Strategy: stop-limit (`trigger` + `limit`) and one-cancels-the-other groups (`group: "name"`) are covered.
3. Financial, earnings, dividends, splits and economic series are covered by `financial(dataset, field)`: the server reads the dataset of the chart symbol from the source in `FUNDAMENTALS_URL` (template with `{dataset}` and `{symbol}`, host allow-listed like any feed), the datasets are listed by `FUNDAMENTALS_DATASETS` and `GET /v1/fundamentals/datasets`. Generic HTTP stays available with `feed(url, field)`.
4. Alternative chart types are on the chart and readable from scripts: `shaped(shape, field)` for heikin, renko, linebreak, range, kagi, pointfigure.
5. Language: `for ... in`, `switch`, `enum`, `varip` and library `import`/`export` (functions, types, enums, constants; Pine library export) are covered.
6. Pine importer (`importPine`) covers indicators, strategies, libraries, loops, arrays, maps, types, methods, drawings and tables, and maps `request.earnings/dividends/splits/financial/economic` to `financial`. The MQL5 importer is not started.
