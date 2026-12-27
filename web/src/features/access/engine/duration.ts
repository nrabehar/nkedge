export type DurationUnit = 'minutes' | 'hours' | 'days'

export type DurationWords = Record<DurationUnit | 'years', (count: number) => string>

export const durationText = (value: number, unit: DurationUnit, words: DurationWords): string => {
	if (unit === 'minutes' && value >= 60 && value % 60 === 0) {
		return durationText(value / 60, 'hours', words)
	}
	if (unit === 'hours' && value >= 24 && value % 24 === 0) {
		return durationText(value / 24, 'days', words)
	}
	if (unit === 'days' && value >= 365 && value % 365 === 0) return words.years(value / 365)
	return words[unit](value)
}

export const withCurrent = (presets: readonly number[], value: number): number[] =>
	[...new Set([...presets, value])].toSorted((a, b) => a - b)
