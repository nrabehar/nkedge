const PACES = [60, 300, 900, 1800, 3600, 10_800, 21_600, 43_200, 86_400, 604_800] as const

const UNITS = [
	{ seconds: 604_800, name: 'week' },
	{ seconds: 86_400, name: 'day' },
	{ seconds: 3600, name: 'hour' },
	{ seconds: 60, name: 'minute' },
	{ seconds: 1, name: 'second' },
] as const

export const paceText = (seconds: number): string => {
	const unit = UNITS.find((item) => seconds % item.seconds === 0) ?? UNITS[4]
	const count = seconds / unit.seconds
	return `${count} ${unit.name}${count === 1 ? '' : 's'}`
}

export const paceOptions = (recommended: number, saved: number | null): number[] =>
	[...new Set([...PACES, recommended, ...(saved === null ? [] : [saved])])].toSorted(
		(a, b) => a - b,
	)
