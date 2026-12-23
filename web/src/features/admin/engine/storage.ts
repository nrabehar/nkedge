const UNITS = ['B', 'kB', 'MB', 'GB', 'TB'] as const

export const formatBytes = (bytes: number): string => {
	let value = bytes
	let unit = 0
	while (value >= 1000 && unit < UNITS.length - 1) {
		value /= 1000
		unit += 1
	}
	const digits = unit === 0 || value >= 100 ? 0 : 1
	return `${Number(value.toFixed(digits))} ${UNITS[unit]}`
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en-US')

export const formatBars = (bars: number): string => compact.format(bars)

export const formatCount = (value: number): string => full.format(value)

export type Stored = {
	storedBars: number
	storedFrom?: Date | null | undefined
	storedTo?: Date | null | undefined
}

export const barsPerMs = ({ storedBars, storedFrom, storedTo }: Stored): number | undefined => {
	if (!storedFrom || !storedTo || storedBars < 2) return undefined
	const span = storedTo.getTime() - storedFrom.getTime()
	return span <= 0 ? undefined : (storedBars - 1) / span
}

export const sizeOf = (
	series: readonly { storedBars: number; storedBytes: number }[],
): { bars: number; bytes: number } => ({
	bars: series.reduce((sum, item) => sum + item.storedBars, 0),
	bytes: series.reduce((sum, item) => sum + item.storedBytes, 0),
})

export type HeldSeries = Stored & {
	id: string
	retainedFrom?: Date | null | undefined
}

export const allocateBars = (
	budget: number,
	series: readonly { id: string; storedBars: number; trimmed: boolean }[],
): Map<string, number | null> => {
	const sorted = series.toSorted((a, b) => a.storedBars - b.storedBars)
	let remaining = budget
	for (const [index, item] of sorted.entries()) {
		const share = Math.max(1, Math.floor(remaining / (sorted.length - index)))
		if (item.storedBars > share) return new Map(series.map((entry) => [entry.id, share]))
		remaining -= item.storedBars
	}
	const trimmed = series.filter((item) => item.trimmed).length
	const extra = trimmed === 0 ? 0 : Math.floor(remaining / trimmed)
	return new Map(series.map((item) => [item.id, item.trimmed ? item.storedBars + extra : null]))
}

export type SeriesPreview = {
	id: string
	keptBars: number
	removedBars: number
	keptFrom: Date | undefined
}

export type BudgetPreview = {
	series: SeriesPreview[]
	removedBars: number
	freedBytes: number
}

const keptFromOf = (series: Stored, keptBars: number): Date | undefined => {
	const density = barsPerMs(series)
	if (keptBars >= series.storedBars || density === undefined || !series.storedTo) {
		return series.storedFrom ?? undefined
	}
	return new Date(series.storedTo.getTime() - (keptBars - 1) / density)
}

export const previewBudget = (
	series: readonly HeldSeries[],
	maxBytes: number | null,
	bytesPerBar: number,
): BudgetPreview => {
	const limits =
		maxBytes === null || bytesPerBar === 0
			? new Map<string, number | null>()
			: allocateBars(
					Math.floor(maxBytes / bytesPerBar),
					series.map((item) => ({
						id: item.id,
						storedBars: item.storedBars,
						trimmed: Boolean(item.retainedFrom),
					})),
				)
	const previews = series.map((item) => {
		const limit = limits.get(item.id) ?? null
		const keptBars = limit === null ? item.storedBars : Math.min(item.storedBars, limit)
		return {
			id: item.id,
			keptBars,
			removedBars: item.storedBars - keptBars,
			keptFrom: keptFromOf(item, keptBars),
		}
	})
	const removedBars = previews.reduce((sum, item) => sum + item.removedBars, 0)
	return {
		series: previews,
		removedBars,
		freedBytes: Math.round(removedBars * bytesPerBar),
	}
}

const UNIT_BYTES = { MB: 1e6, GB: 1e9 } as const
export type SizeUnit = keyof typeof UNIT_BYTES
export const SIZE_UNITS: readonly SizeUnit[] = ['MB', 'GB']

export const parseSize = (value: string, unit: SizeUnit): number | undefined => {
	const parsed = Number(value.replaceAll(/[\s_]/g, '').replace(',', '.'))
	if (value.trim() === '' || !Number.isFinite(parsed)) return undefined
	return Math.round(parsed * UNIT_BYTES[unit])
}

export const sizeInput = (bytes: number): { value: string; unit: SizeUnit } =>
	bytes >= UNIT_BYTES.GB
		? { value: String(Number((bytes / UNIT_BYTES.GB).toFixed(3))), unit: 'GB' }
		: { value: String(Number((bytes / UNIT_BYTES.MB).toFixed(3))), unit: 'MB' }

export const formatSpan = (ms: number): string => {
	const days = ms / 86_400_000
	if (days >= 365) return `${(days / 365).toFixed(1)} years`
	if (days >= 60) return `${Math.round(days / 30.4)} months`
	if (days >= 2) return `${Math.round(days)} days`
	return `${Math.max(1, Math.round(ms / 3_600_000))} hours`
}

const STEPS = [1, 2.5, 5] as const
const PRESETS = 5

export const limitPresets = (min: number, below: number): number[] => {
	const candidates: number[] = []
	for (let scale = 10 ** Math.floor(Math.log10(min)); scale < below; scale *= 10) {
		for (const step of STEPS) {
			const value = step * scale
			if (value >= min && value < below) candidates.push(value)
		}
	}
	if (candidates.length <= PRESETS) return candidates
	return Array.from(
		{ length: PRESETS },
		(_, index) =>
			candidates[Math.round((index * (candidates.length - 1)) / (PRESETS - 1))] ?? min,
	)
}
