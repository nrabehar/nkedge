export const RANGE_IDS = ['1D', '5D', '1M', '3M', '6M', 'YTD', '1Y', '5Y', 'All'] as const

export type RangeId = (typeof RANGE_IDS)[number]

const DAY = 86_400

const SPANS: Record<Exclude<RangeId, 'YTD' | 'All'>, number> = {
	'1D': DAY,
	'5D': 5 * DAY,
	'1M': 30 * DAY,
	'3M': 91 * DAY,
	'6M': 182 * DAY,
	'1Y': 365 * DAY,
	'5Y': 5 * 365 * DAY,
}

export const rangeStart = (id: RangeId, last: number): number | undefined => {
	if (id === 'All') return undefined
	if (id === 'YTD') return Date.UTC(new Date(last * 1000).getUTCFullYear(), 0, 1) / 1000
	return last - SPANS[id]
}
