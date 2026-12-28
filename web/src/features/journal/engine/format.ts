import { formatLevel as price } from '#/signals'

const cache = new Map<string, Intl.NumberFormat>()

const formatter = (key: string, options: Intl.NumberFormatOptions): Intl.NumberFormat => {
	const known = cache.get(key)
	if (known) return known
	const made = new Intl.NumberFormat(undefined, options)
	cache.set(key, made)
	return made
}

const signOf = (value: number, signed: boolean): string => {
	if (value < 0) return '−'
	return signed && value > 0 ? '+' : ''
}

export const formatMoney = (
	value: number,
	currency: string,
	{ signed = false }: { signed?: boolean } = {},
): string => {
	const digits = Math.abs(value) >= 100_000 ? 0 : 2
	const rounded = Math.abs(value) < 0.5 / 10 ** digits ? 0 : value
	const text = formatter(`money-${digits}`, {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})
		.format(Math.abs(rounded))
		.replace(/\u202f/g, '\u00a0')
	return `${signOf(rounded, signed)}${text} ${currency}`
}

export const formatShare = (percent: number, digits = 1): string =>
	`${formatter(`share-${digits}`, { maximumFractionDigits: digits }).format(percent)}%`

export const formatSize = (value: number): string =>
	formatter('size', { maximumFractionDigits: 6 }).format(value)

export const formatTimes = (value: number): string =>
	formatter('times', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value)

export const formatMultiple = (value: number): string => {
	const rounded = Math.abs(value) < 0.05 ? 0 : value
	return `${signOf(rounded, true)}${formatTimes(Math.abs(rounded))}`
}

export const formatPrice = (value: number | null, reference?: number | null): string =>
	price(value, reference)

const stamp = new Intl.DateTimeFormat(undefined, {
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit',
})
const stampYear = new Intl.DateTimeFormat(undefined, {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
})

export const formatStamp = (iso: string): string => {
	const date = new Date(iso)
	return (date.getFullYear() === new Date().getFullYear() ? stamp : stampYear).format(date)
}

export const toneOf = (value: number | null): string => {
	if (value === null || value === 0) return 'text-muted-foreground'
	return value > 0 ? 'text-up' : 'text-down'
}

const pad = (value: number): string => String(value).padStart(2, '0')

export const localInput = (date: Date): string =>
	`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export const isoFromInput = (text: string): string | undefined => {
	const time = Date.parse(text)
	return Number.isNaN(time) ? undefined : new Date(time).toISOString()
}

export const parseAmount = (text: string): number | undefined => {
	const cleaned = text
		.trim()
		.replace(/[\s\u00a0\u202f]/g, '')
		.replace(',', '.')
	if (cleaned === '') return undefined
	const value = Number(cleaned)
	return Number.isFinite(value) ? value : undefined
}
