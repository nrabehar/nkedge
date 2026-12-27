import { useMemo } from 'react'

import type { Bar } from '../engine/bar'
import { compileCached } from '../engine/compile-cache'
import { secondsOf } from '../engine/resolutions'
import { symbolFor } from '../engine/script-symbol'
import { useDrawings } from '../hooks/use-drawings'
import { useFrames } from '../hooks/use-frames'
import { useIndicatorInputs, useRequiredFrames } from '../hooks/use-indicator-inputs'
import { useInstrumentDetails } from '../hooks/use-instruments'
import { findScript } from '../library/script-library'
import { drawingsOf } from '../state/workbench-state'
import type {
	Drawing,
	IndicatorInstance,
	PaneState,
	WorkbenchState,
} from '../state/workbench-state'

const NO_INDICATORS: readonly IndicatorInstance[] = []
const NO_DRAWINGS: readonly Drawing[] = []

export const usePaneScripts = (
	state: WorkbenchState,
	pane: PaneState,
	bars: readonly Bar[],
	ticker: string | undefined,
) => {
	const { indicators, scripts, sync, price } = state
	const step = secondsOf(pane.resolution)
	const zone = useInstrumentDetails(pane.instrumentId).data?.timezone
	const symbol = useMemo(() => symbolFor(ticker, zone), [ticker, zone])
	const wanted = useMemo(
		() =>
			sync.indicators
				? indicators.filter((item) => {
						const entry = findScript(scripts, item.scriptId)
						return entry && !compileCached(entry.source).strategy
					})
				: NO_INDICATORS,
		[indicators, scripts, sync.indicators],
	)
	const frames = useFrames(pane.instrumentId, price, useRequiredFrames(wanted, scripts, step))
	const { inputs } = useIndicatorInputs(wanted, scripts, bars, step, symbol, frames)
	const shown = sync.drawings && !state.drawingOptions.hidden
	const drawings = useDrawings(
		shown ? drawingsOf(state, pane.instrumentId) : NO_DRAWINGS,
		scripts,
		bars,
		step,
		symbol,
	)
	return { inputs, drawings }
}
