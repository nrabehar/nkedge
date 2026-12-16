import type { Bar } from './bar'

export type Currency = { code: string; name: string }

export const CURRENCIES: readonly Currency[] = [
	{ code: 'USD', name: 'US Dollar' },
	{ code: 'EUR', name: 'Euro' },
	{ code: 'GBP', name: 'British Pound' },
	{ code: 'JPY', name: 'Japanese Yen' },
	{ code: 'CHF', name: 'Swiss Franc' },
	{ code: 'AUD', name: 'Australian Dollar' },
	{ code: 'CAD', name: 'Canadian Dollar' },
	{ code: 'NZD', name: 'New Zealand Dollar' },
	{ code: 'CNY', name: 'Chinese Yuan' },
	{ code: 'HKD', name: 'Hong Kong Dollar' },
	{ code: 'SGD', name: 'Singapore Dollar' },
	{ code: 'SEK', name: 'Swedish Krona' },
	{ code: 'NOK', name: 'Norwegian Krone' },
	{ code: 'DKK', name: 'Danish Krone' },
	{ code: 'PLN', name: 'Polish Zloty' },
	{ code: 'CZK', name: 'Czech Koruna' },
	{ code: 'HUF', name: 'Hungarian Forint' },
	{ code: 'TRY', name: 'Turkish Lira' },
	{ code: 'ZAR', name: 'South African Rand' },
	{ code: 'MXN', name: 'Mexican Peso' },
	{ code: 'BRL', name: 'Brazilian Real' },
	{ code: 'INR', name: 'Indian Rupee' },
	{ code: 'KRW', name: 'South Korean Won' },
	{ code: 'AED', name: 'United Arab Emirates Dirham' },
	{ code: 'SAR', name: 'Saudi Riyal' },
	{ code: 'RUB', name: 'Russian Ruble' },
]

const letters = (symbol: string) => symbol.toUpperCase().replaceAll(/[^A-Z]/g, '')

export const quoteCurrency = (symbol: string | undefined): string => {
	const text = symbol ? letters(symbol) : ''
	const tail = text.slice(-3)
	return text.length === 6 && CURRENCIES.some((item) => item.code === tail) ? tail : 'USD'
}

export const pairSymbols = (from: string, to: string): readonly string[] => [
	`${from}${to}`,
	`${to}${from}`,
]

export const matchesCurrency = (currency: Currency, filter: string): boolean => {
	const needle = filter.trim().toLowerCase()
	return (
		needle === '' ||
		currency.code.toLowerCase().includes(needle) ||
		currency.name.toLowerCase().includes(needle)
	)
}

export const convertBars = (bars: readonly Bar[], rate: number | undefined): Bar[] => {
	if (rate === undefined || rate === 1) return [...bars]
	return bars.map((bar) => ({
		...bar,
		open: bar.open * rate,
		high: bar.high * rate,
		low: bar.low * rate,
		close: bar.close * rate,
	}))
}
