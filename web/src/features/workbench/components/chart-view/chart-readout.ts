import type { CrosshairSnapshot } from '../../chart/layer-types'
import type { Bar } from '../../engine/bar'
import { previousDayClose } from '../../engine/day-change'
import { describeBar } from '../../engine/describe-bar'
import { formatCrosshairTime } from '../../engine/time-format'
import type { TimeFormat } from '../../engine/time-format'
import type { ChartSettings } from '../../state/chart-settings'

type ReadoutInput = {
	bars: readonly Bar[]
	snapshot: CrosshairSnapshot | undefined
	settings: ChartSettings
	format: TimeFormat
	step: number
	digits: number
	volume: boolean
	keyboarding: boolean
}

const closeBefore = (bars: readonly Bar[], bar: Bar | undefined): number | undefined => {
	if (!bar) return undefined
	const index = bars.findIndex((candidate) => candidate.time === bar.time)
	return index > 0 ? bars[index - 1]?.close : undefined
}

export const chartReadout = ({
	bars,
	snapshot,
	settings,
	format,
	step,
	digits,
	volume,
	keyboarding,
}: ReadoutInput) => {
	const hovered = snapshot?.bar
	const hoveredPrevious = closeBefore(bars, hovered)
	const legendSnapshot =
		settings.canvas.cursorReadout && snapshot ? { ...snapshot, bar: bars.at(-1) } : snapshot
	const last = legendSnapshot?.bar
	const previousClose = closeBefore(bars, last)
	const dayClose = settings.statusLine.lastDayChange
		? previousDayClose(bars, last?.time, settings.symbol.timezone)
		: undefined
	const timeText =
		snapshot?.time === undefined
			? undefined
			: formatCrosshairTime(snapshot.time, format, step < 60)
	const announcement =
		keyboarding && hovered && timeText
			? describeBar(timeText, hovered, hoveredPrevious, digits, volume)
			: ''
	return { hoveredPrevious, legendSnapshot, previousClose, dayClose, timeText, announcement }
}
