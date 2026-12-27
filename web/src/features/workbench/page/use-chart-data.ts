import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { convertBars, quoteCurrency } from '../engine/currencies'
import { secondsOf } from '../engine/resolutions'
import { symbolFor } from '../engine/script-symbol'
import { reshape } from '../engine/synthetic-bars'
import { useBars } from '../hooks/use-bars'
import { useCompare } from '../hooks/use-compare'
import { useCurrencyRate } from '../hooks/use-currency-rate'
import { useFrames } from '../hooks/use-frames'
import { useIndicatorInputs, useRequiredFrames } from '../hooks/use-indicator-inputs'
import { useInstrument, useInstrumentDetails, useInstrumentSearch } from '../hooks/use-instruments'
import { useReplay } from '../hooks/use-replay'
import { useSpread } from '../hooks/use-spread'
import { workbenchStore } from '../state/workbench-store'
import type { WorkbenchState } from '../state/workbench-state'
import { useChartSettings } from '../state/chart-settings-store'

export const useChartData = (state: WorkbenchState) => {
	const instrument = useInstrument(state.instrumentId)
	const fallback = useInstrumentSearch('')
	const {
		bars: rawBars,
		status,
		feed,
		loadingOlder,
		exhausted,
		loadOlder,
		reload,
	} = useBars({
		instrument: state.instrumentId,
		resolution: state.resolution,
		price: state.price,
	})
	const symbol = instrument.data?.symbol
	const native = quoteCurrency(symbol)
	const rate = useCurrencyRate(native, state.currency)
	const loadedBars = useMemo(() => convertBars(rawBars, rate), [rawBars, rate])
	const replay = useReplay(loadedBars)
	const step = secondsOf(state.resolution)
	const { atrLength, lineBreakDepth, reversalBoxes, kagiMultiple } = useChartSettings().symbol
	const bars = useMemo(
		() =>
			reshape(replay.view, state.chartType, step, {
				atrLength,
				lineBreakDepth,
				reversalBoxes,
				kagiMultiple,
			}),
		[
			replay.view,
			state.chartType,
			step,
			atrLength,
			lineBreakDepth,
			reversalBoxes,
			kagiMultiple,
		],
	)
	const latestBars = useRef(bars)
	useEffect(() => {
		latestBars.current = bars
	}, [bars])
	const getBars = useCallback(() => latestBars.current, [])
	const compareLines = useCompare(state.compare, bars, state.resolution, state.price)
	const [focus, setFocus] = useState<{ time: number; nonce: number }>()
	const spread = useSpread(state.instrumentId, state.resolution)
	const details = useInstrumentDetails(state.instrumentId)
	const scriptSymbol = useMemo(
		() => symbolFor(symbol, details.data?.timezone),
		[symbol, details.data?.timezone],
	)
	const frameCodes = useRequiredFrames(state.indicators, state.scripts, step)
	const frames = useFrames(state.instrumentId, state.price, frameCodes)
	const { inputs, reports } = useIndicatorInputs(
		state.indicators,
		state.scripts,
		bars,
		step,
		scriptSymbol,
		frames,
	)
	const strategies = useMemo(() => reports.filter((report) => report.strategy), [reports])

	const firstAvailable = state.watchlist[0]?.id ?? fallback.data?.[0]?.id
	useEffect(() => {
		if (state.instrumentId === undefined && firstAvailable !== undefined) {
			workbenchStore.update((current) => ({ ...current, instrumentId: firstAvailable }))
		}
	}, [state.instrumentId, firstAvailable])

	const previousCloseOf = (time: number): number | undefined => {
		const index = bars.findIndex((bar) => bar.time === time)
		return index > 0 ? bars[index - 1]?.close : undefined
	}

	return {
		getBars,
		instrument,
		symbol,
		scriptSymbol,
		native,
		rate,
		spread,
		bars,
		step,
		status,
		feed,
		loadingOlder,
		exhausted,
		loadOlder,
		reload,
		replay,
		compareLines,
		focus,
		setFocus,
		frames,
		inputs,
		reports,
		strategies,
		previousCloseOf,
	}
}

export type ChartData = ReturnType<typeof useChartData>
