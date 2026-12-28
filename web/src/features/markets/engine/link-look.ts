const MAX_TINT = 60

export const linkTint = (value: number): string => {
	const tone = value >= 0 ? 'var(--up)' : 'var(--down)'
	return `color-mix(in oklab, ${tone} ${Math.round(Math.abs(value) * MAX_TINT)}%, var(--card))`
}

export const linkText = (value: number): string =>
	`${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}`
