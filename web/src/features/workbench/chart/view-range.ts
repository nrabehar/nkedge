import type { SavedView } from '../state/viewport-store'

export type LogicalRange = { from: number; to: number }

const AT_EDGE = -0.5

export const toSavedView = (
	range: LogicalRange,
	times: readonly number[],
): SavedView | undefined => {
	const last = times.length - 1
	const span = range.to - range.from
	if (last < 0 || !(span > 0)) return undefined
	const offset = range.to - last
	if (offset >= AT_EDGE) return { span, offset, toTime: null }
	const index = Math.min(Math.max(Math.round(range.to), 0), last)
	const toTime = times[index]
	return toTime === undefined ? undefined : { span, offset, toTime }
}

export const toLogicalRange = (
	view: SavedView,
	times: readonly number[],
): LogicalRange | undefined => {
	const last = times.length - 1
	if (last < 0) return undefined
	let to = last + view.offset
	if (view.toTime !== null) {
		const found = times.findIndex((time) => time >= (view.toTime ?? 0))
		to = found < 0 ? last : found
	}
	return { from: to - view.span, to }
}

export const ZOOM_STEP = 1.25
export const MIN_VISIBLE_BARS = 8

export const zoomedRange = (range: LogicalRange, direction: 1 | -1): LogicalRange => {
	const span = range.to - range.from
	const next = direction > 0 ? span / ZOOM_STEP : span * ZOOM_STEP
	return { from: range.to - Math.max(next, MIN_VISIBLE_BARS), to: range.to }
}

export const latestInView = (range: LogicalRange, count: number): boolean =>
	count > 0 && range.to >= count - 1
