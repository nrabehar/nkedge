export const DATA_VIEWS = ['releases', 'series', 'documents'] as const
export type DataView = (typeof DATA_VIEWS)[number]

export const RANGES = ['past', 'upcoming', 'month'] as const
export type Range = (typeof RANGES)[number]

export const IMPORTANCES = ['any', 'medium', 'high'] as const
export type Importance = (typeof IMPORTANCES)[number]

const DAY_MS = 86_400_000

const MINUTE_MS = 60_000

export const rangeWindow = (range: Range, at: number): { from: string; to: string } => {
	const now = Math.floor(at / MINUTE_MS) * MINUTE_MS
	const day = Math.floor(now / DAY_MS) * DAY_MS
	if (range === 'upcoming')
		return { from: new Date(now).toISOString(), to: new Date(day + 8 * DAY_MS).toISOString() }
	const days = range === 'month' ? 30 : 7
	return { from: new Date(day - days * DAY_MS).toISOString(), to: new Date(now).toISOString() }
}

export const MIN_IMPORTANCE: Record<Importance, number> = { any: 0, medium: 2, high: 3 }

export const revised = (event: { actual: number | null; firstActual: number | null }): boolean =>
	event.actual !== null && event.firstActual !== null && event.actual !== event.firstActual

export const viewForSource = (kind: string | null): DataView => {
	if (kind === 'documents') return 'documents'
	if (kind === 'series') return 'series'
	return 'releases'
}
