export const priceDigits = (reference: number | undefined): number => {
	if (reference === undefined || !Number.isFinite(reference)) return 2
	const size = Math.abs(reference)
	if (size >= 1000) return 2
	if (size >= 100) return 3
	if (size >= 10) return 4
	return 5
}

export const formatLevel = (level: number): string => level.toFixed(priceDigits(level))

export const formatPrice = (value: number | undefined, digits: number): string =>
	value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(digits)

export const formatVolume = (value: number): string => {
	const size = Math.abs(value)
	if (size >= 1e9) return `${(value / 1e9).toFixed(2)}B`
	if (size >= 1e6) return `${(value / 1e6).toFixed(2)}M`
	if (size >= 1e3) return `${(value / 1e3).toFixed(2)}K`
	return value.toFixed(0)
}

export const formatChange = (close: number, previous: number | undefined, digits: number) => {
	if (previous === undefined || previous === 0) return undefined
	const delta = close - previous
	const percent = (delta / previous) * 100
	const sign = delta > 0 ? '+' : ''
	return {
		text: `${sign}${delta.toFixed(digits)} (${sign}${percent.toFixed(2)}%)`,
		direction: delta > 0 ? ('up' as const) : delta < 0 ? ('down' as const) : ('flat' as const),
	}
}

export const formatBarTime = (seconds: number): string =>
	new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' ')
