import type { Bar } from '../../engine/bar'
import type { LogicalRange } from '../view-range'

type PriceRange = { from: number; to: number }

const visibleBars = (bars: readonly Bar[], range: LogicalRange): Bar[] => {
	const from = Math.max(0, Math.floor(range.from))
	const to = Math.min(bars.length - 1, Math.ceil(range.to))
	const visible: Bar[] = []
	for (let index = from; index <= to; index += 1) {
		const bar = bars[index]
		if (bar) visible.push(bar)
	}
	return visible
}

export const visibleExtremes = (
	bars: readonly Bar[],
	range: LogicalRange | null,
): { high: number; low: number } | undefined => {
	if (!range || bars.length === 0) return undefined
	let high = -Infinity
	let low = Infinity
	for (const bar of visibleBars(bars, range)) {
		high = Math.max(high, bar.high)
		low = Math.min(low, bar.low)
	}
	return Number.isFinite(high) && Number.isFinite(low) ? { high, low } : undefined
}

export const mostlyOutside = (
	bars: readonly Bar[],
	range: LogicalRange,
	prices: PriceRange,
): boolean => {
	const visible = visibleBars(bars, range)
	const inside = visible.filter((bar) => bar.high >= prices.from && bar.low <= prices.to)
	return visible.length > 0 && inside.length * 2 < visible.length
}
