export const priceDigits = (reference: number | undefined): number => {
	if (reference === undefined || !Number.isFinite(reference)) return 2
	const size = Math.abs(reference)
	if (size >= 1000) return 2
	if (size >= 100) return 3
	if (size >= 10) return 4
	return 5
}

const DEFAULT_LOCALE = 'en-US'
const grouped = new Map<number, Intl.NumberFormat>()
let numberLocale = DEFAULT_LOCALE

export const resolveLocale = (choice: string, browser: readonly string[]): string => {
	const wanted = choice === 'browser' ? browser[0] : choice
	if (!wanted) return DEFAULT_LOCALE
	return Intl.NumberFormat.supportedLocalesOf([wanted])[0] ?? DEFAULT_LOCALE
}

export const setNumberLocale = (locale: string): void => {
	if (locale === numberLocale) return
	numberLocale = locale
	grouped.clear()
}

export const displayLocale = (): string => numberLocale

export const groupedNumber = (value: number, digits: number): string => {
	const cached = grouped.get(digits)
	const format =
		cached ??
		new Intl.NumberFormat(numberLocale, {
			minimumFractionDigits: digits,
			maximumFractionDigits: digits,
		})
	if (!cached) grouped.set(digits, format)
	return format.format(value)
}

export const formatLevel = (level: number): string => level.toFixed(priceDigits(level))

export const formatPrice = (value: number | undefined, digits: number): string =>
	value === undefined || !Number.isFinite(value) ? '—' : groupedNumber(value, digits)

export const formatVolume = (value: number): string => {
	const size = Math.abs(value)
	if (size >= 1e9) return `${groupedNumber(value / 1e9, 2)}B`
	if (size >= 1e6) return `${groupedNumber(value / 1e6, 2)}M`
	if (size >= 1e3) return `${groupedNumber(value / 1e3, 2)}K`
	return groupedNumber(value, 0)
}

export const formatChange = (close: number, previous: number | undefined, digits: number) => {
	if (previous === undefined || previous === 0) return undefined
	const delta = close - previous
	const percent = (delta / previous) * 100
	const sign = delta > 0 ? '+' : ''
	return {
		text: `${sign}${groupedNumber(delta, digits)} (${sign}${groupedNumber(percent, 2)}%)`.replaceAll(
			'-',
			'\u2212',
		),
		direction: delta > 0 ? ('up' as const) : delta < 0 ? ('down' as const) : ('flat' as const),
	}
}

export const formatBarTime = (seconds: number): string =>
	new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' ')
