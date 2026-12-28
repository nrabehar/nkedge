import { CURRENCIES } from './currencies'
import type { Table } from './table-reader'

export const IMPORT_FIELDS = [
	'symbol',
	'side',
	'size',
	'openTime',
	'openPrice',
	'closeTime',
	'closePrice',
	'profit',
	'stop',
	'target',
	'commission',
	'swap',
	'tax',
	'fees',
	'units',
	'id',
	'tags',
	'notes',
] as const
export type ImportField = (typeof IMPORT_FIELDS)[number]
export const REQUIRED_FIELDS: readonly ImportField[] = [
	'symbol',
	'side',
	'size',
	'openTime',
	'openPrice',
]

export type Columns = Partial<Record<ImportField, number>>
export type ImportFormat = 'mt5' | 'mt4' | 'ctrader' | 'nkedge' | 'other'
export type DetectedTable = {
	format: ImportFormat
	header: string[]
	columns: Columns
	rows: Table
}

type Signature = {
	format: Exclude<ImportFormat, 'other'>
	needs: readonly string[]
	columns: Readonly<Partial<Record<ImportField, readonly [name: string, occurrence: number]>>>
}

const SIGNATURES: readonly Signature[] = [
	{
		format: 'nkedge',
		needs: ['trade id', 'market', 'side', 'opened', 'entry price'],
		columns: {
			id: ['trade id', 0],
			symbol: ['market', 0],
			side: ['side', 0],
			size: ['size', 0],
			units: ['units per lot', 0],
			openTime: ['opened', 0],
			openPrice: ['entry price', 0],
			stop: ['stop', 0],
			target: ['target', 0],
			closeTime: ['closed', 0],
			closePrice: ['exit price', 0],
			profit: ['profit before fees', 0],
			fees: ['fees', 0],
			tags: ['tags', 0],
			notes: ['notes', 0],
		},
	},
	{
		format: 'mt5',
		needs: ['time', 'position', 'symbol', 'type', 'volume', 'price', 'profit'],
		columns: {
			openTime: ['time', 0],
			id: ['position', 0],
			symbol: ['symbol', 0],
			side: ['type', 0],
			size: ['volume', 0],
			openPrice: ['price', 0],
			stop: ['s / l', 0],
			target: ['t / p', 0],
			closeTime: ['time', 1],
			closePrice: ['price', 1],
			commission: ['commission', 0],
			swap: ['swap', 0],
			profit: ['profit', 0],
		},
	},
	{
		format: 'mt4',
		needs: ['ticket', 'open time', 'type', 'size', 'item', 'price', 'profit'],
		columns: {
			id: ['ticket', 0],
			openTime: ['open time', 0],
			side: ['type', 0],
			size: ['size', 0],
			symbol: ['item', 0],
			openPrice: ['price', 0],
			stop: ['s / l', 0],
			target: ['t / p', 0],
			closeTime: ['close time', 0],
			closePrice: ['price', 1],
			commission: ['commission', 0],
			tax: ['taxes', 0],
			swap: ['swap', 0],
			profit: ['profit', 0],
		},
	},
	{
		format: 'ctrader',
		needs: ['symbol', 'opening direction', 'closing time', 'entry price', 'closing price'],
		columns: {
			id: ['id', 0],
			symbol: ['symbol', 0],
			side: ['opening direction', 0],
			size: ['closing quantity', 0],
			openTime: ['opening time', 0],
			openPrice: ['entry price', 0],
			closeTime: ['closing time', 0],
			closePrice: ['closing price', 0],
			commission: ['commissions', 0],
			swap: ['swap', 0],
			profit: ['gross', 0],
			tags: ['label', 0],
			notes: ['comment', 0],
		},
	},
]

const GUESSES: readonly (readonly [ImportField, RegExp])[] = [
	['openTime', /^(open(ed|ing)?|entry) ?(time|date)|^opened$|^date\/?time$|^(date|time)$/],
	['closeTime', /^(close(d)?|closing|exit) ?(time|date)|^closed$/],
	['openPrice', /^(open(ing)?|entry|avg\.? entry) ?price$|^entry$|^price$/],
	['closePrice', /^(close|closing|exit|avg\.? exit) ?price$|^exit$/],
	['symbol', /^(symbol|market|item|instrument|ticker|pair|asset)$/],
	['side', /^(side|type|direction|action|opening direction|buy\/sell)$/],
	['size', /^(size|volume|quantity|qty|lots?|amount|units|closing quantity)$/],
	['profit', /^(gross|profit|p ?[/&]? ?l|pnl|result|net|gross p.*l|net p.*l|realized.*)\b/],
	['stop', /^(s ?\/ ?l|sl|stop( ?loss)?)$/],
	['target', /^(t ?\/ ?p|tp|target|take ?profit)$/],
	['commission', /^commissions?$/],
	['swap', /^(swap|financing|overnight.*)$/],
	['tax', /^tax(es)?$/],
	['fees', /^fees?$/],
	['units', /^(units per lot|contract size|multiplier)$/],
	['id', /^(id|ticket|position|position id|trade id|deal|order id)$/],
	['tags', /^(tags?|label|setup|strategy)$/],
	['notes', /^(notes?|comments?)$/],
]

const CURRENCY_END = new RegExp(`( (${CURRENCIES.join('|')})| ?[€$£¥])$`, 'i')

const clean = (cell: string): string =>
	cell
		.toLowerCase()
		.replace(/\([^)]*\)/g, '')
		.replace(/[_\s]+/g, ' ')
		.trim()
		.replace(CURRENCY_END, '')

const occurrence = (header: readonly string[], name: string, count: number): number => {
	let seen = 0
	return header.findIndex((cell) => {
		if (clean(cell) !== name) return false
		seen += 1
		return seen > count
	})
}

export const guessColumns = (header: readonly string[]): Columns => {
	const columns: Columns = {}
	const taken = new Set<number>()
	for (const [field, pattern] of GUESSES) {
		const index = header.findIndex((cell, at) => !taken.has(at) && pattern.test(clean(cell)))
		if (index === -1) continue
		columns[field] = index
		taken.add(index)
	}
	return columns
}

const signedColumns = (header: readonly string[], signature: Signature): Columns => {
	const columns: Columns = {}
	for (const field of IMPORT_FIELDS) {
		const wanted = signature.columns[field]
		if (!wanted) continue
		const index = occurrence(header, wanted[0], wanted[1])
		if (index !== -1) columns[field] = index
	}
	return columns
}

const HEADER_SCAN = 400

export const detectTable = (table: Table): DetectedTable | undefined => {
	const scanned = table.slice(0, HEADER_SCAN)
	for (const signature of SIGNATURES) {
		const at = scanned.findIndex((row) => {
			const names = new Set(row.map(clean))
			return signature.needs.every((name) => names.has(name))
		})
		const header = scanned[at]
		if (!header) continue
		return {
			format: signature.format,
			header,
			columns: signedColumns(header, signature),
			rows: table.slice(at + 1),
		}
	}
	const known = scanned.map((row) => Object.keys(guessColumns(row)).length)
	const best = known.indexOf(Math.max(0, ...known))
	const header = scanned[best]
	return header && (known[best] ?? 0) >= 2
		? {
				format: 'other',
				header,
				columns: guessColumns(header),
				rows: table.slice(best + 1),
			}
		: undefined
}
