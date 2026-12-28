export interface IconSubject {
	symbol: string
	type?: string | undefined
}

export type InstrumentGlyph =
	'bitcoin' | 'ethereum' | 'coin' | 'metal' | 'oil' | 'gas' | 'grain' | 'coffee'

export type InstrumentIconSpec =
	| { kind: 'single'; sources: readonly string[]; label: string; glyph?: InstrumentGlyph }
	| { kind: 'pair'; base: readonly string[]; quote: readonly string[]; label: string }
	| { kind: 'none'; label: string; glyph?: InstrumentGlyph }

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

const COINS: Readonly<Record<string, InstrumentGlyph>> = { BTC: 'bitcoin', ETH: 'ethereum' }

const GOODS: readonly (readonly [RegExp, InstrumentGlyph])[] = [
	[/GOLD|SILVER|PLATIN|PALLAD|COPPER|^XA[UG]|^XP[TD]/, 'metal'],
	[/GAS/, 'gas'],
	[/OIL|BRENT|WTI|CRUDE/, 'oil'],
	[/WHEAT|CORN|SOY|OATS|RICE/, 'grain'],
	[/COFFEE|COCOA/, 'coffee'],
]

const INDEX_FLAGS: Readonly<Record<string, string>> = {
	US: 'US',
	DE: 'DE',
	UK: 'GB',
	FR: 'FR',
	EU: 'EU',
	J: 'JP',
	JP: 'JP',
	HK: 'HK',
	AU: 'AU',
	ES: 'ES',
	SP: 'ES',
	IT: 'IT',
	CN: 'CN',
	CH: 'CH',
	NL: 'NL',
	SG: 'SG',
	IN: 'IN',
}

const clean = (symbol: string) => symbol.replace(/[^A-Za-z]/g, '').toUpperCase()

const isCurrencyType = (type: string) => /curr|forex|fx/i.test(type)
const isCryptoType = (type: string) => /crypto/i.test(type)
const isIndexType = (type: string) => /ind(ex|ic)/i.test(type)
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
		return {
			kind: 'single',
			sources: COINS[base] ? [] : cryptoUrls(base),
			label: base,
			glyph: COINS[base] ?? 'coin',
		}
	}
	if (isCurrencyType(type) && letters.length === 6) {
		const base = letters.slice(0, 3)
		const quote = letters.slice(3)
		return { kind: 'pair', base: [flagUrl(base)], quote: [flagUrl(quote)], label: base }
	}
	if (isShareType(type) && letters.length > 0) {
		return { kind: 'single', sources: shareUrls(symbol), label: letters }
	}
	const country = isIndexType(type) ? INDEX_FLAGS[letters] : undefined
	if (country) return { kind: 'single', sources: [flagUrl(country)], label: letters }
	const glyph = GOODS.find(([pattern]) => pattern.test(letters))?.[1]
	return { kind: 'none', label: letters || symbol, ...(glyph ? { glyph } : {}) }
}
