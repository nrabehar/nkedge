import { i18n } from '@/shared/i18n/instance'

const MAX_FRACTION_DIGITS = 8

type DecimalFormatOptions = {
	currency?: string
	signed?: boolean
	maximumFractionDigits?: number
}

type NumberFormat = { formatter: Intl.NumberFormat; suffix: string }

const plainFormat = (maximumFractionDigits: number, suffix = ''): NumberFormat => ({
	formatter: new Intl.NumberFormat(i18n.language, { maximumFractionDigits }),
	suffix,
})

const formatFor = (currency: string | undefined, maximumFractionDigits: number): NumberFormat => {
	if (!currency) return plainFormat(maximumFractionDigits)
	try {
		return {
			formatter: new Intl.NumberFormat(i18n.language, {
				style: 'currency',
				currency,
				maximumFractionDigits,
			}),
			suffix: '',
		}
	} catch {
		return plainFormat(maximumFractionDigits, ` ${currency}`)
	}
}

export const formatDecimal = (
	value: string,
	{ currency, signed = false, maximumFractionDigits = 2 }: DecimalFormatOptions = {},
) => {
	const amount = Number(value)
	if (!Number.isFinite(amount)) return value

	const { formatter, suffix } = formatFor(
		currency,
		Math.min(maximumFractionDigits, MAX_FRACTION_DIGITS),
	)
	const text = `${formatter.format(Math.abs(amount))}${suffix}`

	if (amount < 0) return `−${text}`
	return signed && amount > 0 ? `+${text}` : text
}

export const trendOf = (value: string | null): 'up' | 'down' | 'flat' => {
	const amount = Number(value)
	if (!Number.isFinite(amount) || amount === 0) return 'flat'
	return amount > 0 ? 'up' : 'down'
}
