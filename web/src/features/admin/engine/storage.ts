const UNITS = ['B', 'kB', 'MB', 'GB', 'TB'] as const

export const formatBytes = (bytes: number): string => {
	let value = bytes
	let unit = 0
	while (value >= 1000 && unit < UNITS.length - 1) {
		value /= 1000
		unit += 1
	}
	const digits = unit === 0 || value >= 100 ? 0 : 1
	return `${value.toFixed(digits)} ${UNITS[unit]}`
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

export type LimitPreview = {
	keptBars: number
	removedBars: number
	freedBytes: number
	keptFrom: Date | undefined
}

export const previewLimit = (
	series: Stored,
	maxBars: number | null,
	bytesPerBar: number,
): LimitPreview => {
	const keptBars = maxBars === null ? series.storedBars : Math.min(series.storedBars, maxBars)
	const removedBars = series.storedBars - keptBars
	const density = barsPerMs(series)
	const keptFrom =
		removedBars > 0 && density !== undefined && series.storedTo
			? new Date(series.storedTo.getTime() - (keptBars - 1) / density)
			: (series.storedFrom ?? undefined)
	return {
		keptBars,
		removedBars,
		freedBytes: Math.round(removedBars * bytesPerBar),
		keptFrom,
	}
}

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
