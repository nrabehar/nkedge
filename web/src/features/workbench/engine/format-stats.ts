export const formatMoney = (value: number | undefined): string => {
	if (value === undefined || !Number.isFinite(value)) return '—'
	const text = Math.abs(value).toLocaleString('en-US', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	})
	return value < 0 ? `−${text}` : text
}

export const formatSigned = (value: number | undefined): string => {
	if (value === undefined || !Number.isFinite(value)) return '—'
	return value > 0 ? `+${formatMoney(value)}` : formatMoney(value)
}

export const formatPercent = (ratio: number | undefined, digits = 2): string => {
	if (ratio === undefined || !Number.isFinite(ratio)) return '—'
	const text = `${(Math.abs(ratio) * 100).toFixed(digits)}%`
	return ratio < 0 ? `−${text}` : text
}

export const formatSignedPercent = (ratio: number | undefined, digits = 2): string => {
	if (ratio === undefined || !Number.isFinite(ratio)) return '—'
	return ratio > 0 ? `+${formatPercent(ratio, digits)}` : formatPercent(ratio, digits)
}

export const formatRatio = (value: number | undefined): string => {
	if (value === undefined) return '—'
	if (value === Number.POSITIVE_INFINITY) return '∞'
	return Number.isFinite(value) ? value.toFixed(2) : '—'
}

export const formatQuantity = (value: number): string => {
	const size = Math.abs(value)
	if (size >= 1000) return value.toFixed(0)
	if (size >= 10) return value.toFixed(2)
	return value.toFixed(4)
}

export const formatStamp = (milliseconds: number): string =>
	new Date(milliseconds).toISOString().slice(0, 16).replace('T', ' ')

export const trend = (value: number): 'text-up' | 'text-down' | 'text-foreground' =>
	value > 0 ? 'text-up' : value < 0 ? 'text-down' : 'text-foreground'

export const formatScore = (metric: string, value: number | null | undefined): string => {
	if (value === null || value === undefined) return '—'
	switch (metric) {
		case 'netProfit':
		case 'averageTrade':
			return formatSigned(value)
		case 'totalReturn':
			return formatSignedPercent(value)
		case 'percentProfitable':
		case 'maxDrawdownPercent':
			return formatPercent(value, 1)
		case 'trades':
			return String(Math.round(value))
		default:
			return formatRatio(value)
	}
}
