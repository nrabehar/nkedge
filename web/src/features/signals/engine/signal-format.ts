import { formatDecimal, trendOf } from '$/format-decimal'

import { signalsCopy as copy } from '../copy'

const text = (value: number | null): string | null => (value === null ? null : String(value))

export const formatPercent = (value: number | null): string =>
	value === null ? copy.none : `${formatDecimal(String(value), { signed: true })}%`

export const formatProfitFactor = (value: number | null): string =>
	value === null ? copy.infinite : formatDecimal(String(value))

const priceDigits = (reference: number): number => {
	const size = Math.abs(reference)
	if (size >= 1000) return 2
	if (size >= 100) return 3
	if (size >= 10) return 4
	return 5
}

const levelFormats = new Map<number, Intl.NumberFormat>()

const levelFormat = (digits: number): Intl.NumberFormat => {
	const known = levelFormats.get(digits)
	if (known) return known
	const made = new Intl.NumberFormat(undefined, {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	})
	levelFormats.set(digits, made)
	return made
}

export const formatLevel = (value: number | null, reference?: number | null): string =>
	value === null ? copy.none : levelFormat(priceDigits(reference ?? value)).format(value)

export const toneOf = (value: number | null): string => {
	const trend = trendOf(text(value))
	if (trend === 'up') return 'text-up'
	if (trend === 'down') return 'text-down'
	return 'text-muted-foreground'
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
})

export const formatDay = (iso: string): string => dayFormat.format(new Date(iso))
