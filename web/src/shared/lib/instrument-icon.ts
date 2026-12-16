export interface IconSubject {
	symbol: string
	type?: string | undefined
}

export type InstrumentIconSpec =
	| { kind: 'single'; sources: readonly string[]; label: string }
	| { kind: 'pair'; base: readonly string[]; quote: readonly string[]; label: string }
	| { kind: 'none'; label: string }

const QUOTES = [
	'USDT',
	'USDC',
	'USD',
	'EUR',
	'GBP',
	'JPY',
	'AUD',
	'CAD',
	'CHF',
	'NZD',
	'BTC',
	'ETH',
]

const clean = (symbol: string) => symbol.replace(/[^A-Za-z]/g, '').toUpperCase()

const isCurrencyType = (type: string) => /curr|forex|fx/i.test(type)
const isCryptoType = (type: string) => /crypto/i.test(type)
const isShareType = (type: string) => /share|stock|equit/i.test(type)

export const cryptoBase = (symbol: string): string => {
	const letters = clean(symbol)
	const quote = QUOTES.find((item) => letters.length > item.length && letters.endsWith(item))
	return quote ? letters.slice(0, -quote.length) : letters
}

export const flagUrl = (currency: string): string =>
	`https://flagcdn.com/w40/${currency.slice(0, 2).toLowerCase()}.png`

export const cryptoUrls = (base: string): string[] => [
	`https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/svg/color/${base.toLowerCase()}.svg`,
]

export const shareUrls = (symbol: string): string[] => [
	`https://financialmodelingprep.com/image-stock/${clean(symbol)}.png`,
]

export const iconFor = ({ symbol, type = '' }: IconSubject): InstrumentIconSpec => {
	const letters = clean(symbol)
	if (isCryptoType(type)) {
		const base = cryptoBase(symbol)
		return { kind: 'single', sources: cryptoUrls(base), label: base }
	}
	if (isCurrencyType(type) && letters.length === 6) {
		const base = letters.slice(0, 3)
		const quote = letters.slice(3)
		return { kind: 'pair', base: [flagUrl(base)], quote: [flagUrl(quote)], label: base }
	}
	if (isShareType(type) && letters.length > 0) {
		return { kind: 'single', sources: shareUrls(symbol), label: letters }
	}
	return { kind: 'none', label: letters || symbol }
}
