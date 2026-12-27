import type { ImportedTrade, Side } from '../api/journal-api'
import { brokerToUtc } from './broker-time'
import type { Columns, DetectedTable, ImportField, ImportFormat } from './import-columns'

export type DateOrder = 'day' | 'month'
export type Zone = number | 'local' | 'broker'
export type ImportOptions = {
	columns: Columns
	zone: Zone
	dateOrder: DateOrder
}

export const SKIP_REASONS = [
	'not_trade',
	'bad_date',
	'bad_number',
	'half_closed',
	'future',
] as const
export type SkipReason = (typeof SKIP_REASONS)[number]
export type ParsedImport = {
	trades: ImportedTrade[]
	skipped: Partial<Record<SkipReason, number>>
}

const NOT_DIGIT = /[^\d.,+-]/g

export const parseNumber = (text: string): number | undefined => {
	const negative = /^\(.*\)$/.test(text.trim())
	const raw = (text.split('/')[0] ?? '').replace(/\u2212/g, '-').replace(NOT_DIGIT, '')
	const found = /[+-]?\d[\d.,]*/.exec(raw)?.[0]
	if (!found) return undefined
	const comma = found.lastIndexOf(',')
	const dot = found.lastIndexOf('.')
	let plain = found
	if (comma !== -1 && dot !== -1) {
		plain = comma > dot ? found.replace(/\./g, '').replace(',', '.') : found.replace(/,/g, '')
	} else if (comma !== -1) {
		const thousands = /^[+-]?\d{1,3}(,\d{3}){2,}$/.test(found)
		plain = thousands ? found.replace(/,/g, '') : found.replace(',', '.')
	} else if (/^[+-]?\d{1,3}(\.\d{3}){2,}$/.test(found)) plain = found.replace(/\./g, '')
	const value = Number(plain)
	if (!Number.isFinite(value)) return undefined
	return negative ? -Math.abs(value) : value
}

export const parseSide = (text: string): Side | undefined => {
	const word = text.trim().toLowerCase()
	if (['buy', 'long', 'b', 'achat'].includes(word)) return 'long'
	return ['sell', 'short', 's', 'vente'].includes(word) ? 'short' : undefined
}

const DATE =
	/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(am|pm)?$/i

export const parseDate = (
	text: string,
	{ zone, dateOrder }: Pick<ImportOptions, 'zone' | 'dateOrder'>,
): string | undefined => {
	const trimmed = text.trim()
	if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(trimmed)) {
		const time = Date.parse(trimmed)
		return Number.isNaN(time) ? undefined : new Date(time).toISOString()
	}
	const match = DATE.exec(trimmed)
	if (!match) return undefined
	const [, first = '', second = '', third = '', hours = '0', minutes = '0', seconds = '0'] = match
	const yearFirst = first.length === 4
	const [year, month, day] = yearFirst
		? [Number(first), Number(second), Number(third)]
		: [
				third.length === 2 ? 2000 + Number(third) : Number(third),
				Number(dateOrder === 'day' ? second : first),
				Number(dateOrder === 'day' ? first : second),
			]
	const evening = match[7]?.toLowerCase()
	const hour = evening ? (Number(hours) % 12) + (evening === 'pm' ? 12 : 0) : Number(hours)
	if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23) return undefined
	const parts = [year, month - 1, day, hour, Number(minutes), Number(seconds)] as const
	const wall = Date.UTC(...parts)
	const date =
		zone === 'local'
			? new Date(...parts)
			: new Date(zone === 'broker' ? brokerToUtc(wall) : wall - zone * 60_000)
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

const isDayFirst = (cells: readonly string[]): boolean | undefined => {
	for (const cell of cells) {
		const match = /^(\d{1,2})[./-](\d{1,2})[./-]/.exec(cell.trim())
		if (!match) continue
		if (Number(match[1]) > 12) return true
		if (Number(match[2]) > 12) return false
	}
	return undefined
}

export const guessZone = (format: ImportFormat): Zone =>
	format === 'mt4' || format === 'mt5' ? 'broker' : 'local'

export const guessDateOrder = (table: DetectedTable): DateOrder => {
	const { openTime } = table.columns
	const cells = openTime === undefined ? [] : table.rows.map((row) => row[openTime] ?? '')
	return isDayFirst(cells) === false ? 'month' : 'day'
}

const LOTS: ReadonlySet<ImportFormat> = new Set(['mt4', 'mt5', 'ctrader'])

export const unitsPerLot = (symbol: string, format: ImportFormat): number => {
	if (!LOTS.has(format)) return 1
	const name = symbol.toUpperCase().replace(/[^A-Z]/g, '')
	if (/^(XAU|GOLD)/.test(name)) return 100
	if (/^(XAG|SILVER)/.test(name)) return 5000
	return /^(EUR|GBP|USD|AUD|NZD|CAD|CHF|JPY|SEK|NOK|SGD|HKD|TRY|ZAR|MXN|PLN)(USD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|SEK|NOK|SGD|HKD|TRY|ZAR|MXN|PLN)/.test(
		name,
	)
		? 100_000
		: 1
}

const costsPositive = (table: DetectedTable, column: number | undefined): boolean =>
	column !== undefined &&
	table.format === 'other' &&
	table.rows.every((row) => (parseNumber(row[column] ?? '') ?? 0) >= 0)

export const parseTrades = (table: DetectedTable, options: ImportOptions): ParsedImport => {
	const { columns } = options
	const trades: ImportedTrade[] = []
	const skipped: ParsedImport['skipped'] = {}
	const skip = (reason: SkipReason) => {
		skipped[reason] = (skipped[reason] ?? 0) + 1
	}
	const positiveCommission = costsPositive(table, columns.commission)
	for (const row of table.rows) {
		const cell = (field: ImportField): string => {
			const index = columns[field]
			return index === undefined ? '' : (row[index] ?? '')
		}
		const level = (field: ImportField): number | null => {
			const value = parseNumber(cell(field))
			return value !== undefined && value > 0 ? value : null
		}
		const side = parseSide(cell('side'))
		const symbol = cell('symbol').trim()
		if (!side || !symbol) {
			skip('not_trade')
			continue
		}
		const entryAt = parseDate(cell('openTime'), options)
		const closeText = cell('closeTime').trim()
		const exitAt = closeText === '' ? undefined : parseDate(closeText, options)
		if (!entryAt || (closeText !== '' && !exitAt)) {
			skip('bad_date')
			continue
		}
		if (Date.parse(exitAt ?? entryAt) > Date.now()) {
			skip('future')
			continue
		}
		const size = parseNumber(cell('size'))
		const entryPrice = level('openPrice')
		if (size === undefined || size === 0 || entryPrice === null) {
			skip('bad_number')
			continue
		}
		const exitPrice = level('closePrice') ?? undefined
		if ((exitAt === undefined) !== (exitPrice === undefined)) {
			skip('half_closed')
			continue
		}
		const commission = parseNumber(cell('commission')) ?? 0
		const id = cell('id').trim()
		const fees =
			(parseNumber(cell('fees')) ?? 0) +
			(positiveCommission ? commission : -commission) -
			(parseNumber(cell('swap')) ?? 0) -
			(parseNumber(cell('tax')) ?? 0)
		trades.push({
			...(id ? { externalId: `${table.format}:${id}`.slice(0, 120) } : {}),
			symbol: symbol.slice(0, 60),
			side,
			size: Math.abs(size),
			contractSize: level('units') ?? unitsPerLot(symbol, table.format),
			entryAt,
			entryPrice,
			stop: level('stop'),
			target: level('target'),
			...(exitAt && exitPrice ? { exitAt, exitPrice } : {}),
			profit: parseNumber(cell('profit')) ?? null,
			fees: Object.is(fees, -0) ? 0 : fees,
			notes: cell('notes').slice(0, 10_000),
			tags: cell('tags')
				.split(/[|,;]/)
				.map((tag) => tag.trim().slice(0, 40))
				.filter(Boolean)
				.slice(0, 20),
		})
	}
	return { trades, skipped }
}
