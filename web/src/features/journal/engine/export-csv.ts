import type { JournalTrade } from '../api/journal-api'

const HEADER = [
	'Trade ID',
	'Market',
	'Side',
	'Size',
	'Units per lot',
	'Price currency',
	'Opened',
	'Entry price',
	'Stop',
	'Target',
	'Closed',
	'Exit price',
	'Profit before fees',
	'Fees',
	'Result',
	'Account currency',
	'Close reason',
	'Estimated',
	'Origin',
	'Tags',
	'Notes',
]

const FORMULA = /^[=+\-@\t\r]/

const textCell = (value: string): string => {
	const safe = FORMULA.test(value) ? `'${value}` : value
	return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const numberCell = (value: number | null): string => (value === null ? '' : String(value))

const line = (trade: JournalTrade): string => {
	const result = trade.status === 'open' && trade.exits.length === 0 ? null : trade.result
	return [
		trade.id,
		textCell(trade.symbol),
		trade.side,
		numberCell(trade.size),
		numberCell(trade.contractSize),
		trade.quoteCurrency,
		trade.entryAt,
		numberCell(trade.entryPrice),
		numberCell(trade.stop),
		numberCell(trade.target),
		trade.exitAt ?? '',
		numberCell(trade.status === 'closed' ? trade.exitPrice : null),
		numberCell(result === null ? null : Number((result + trade.fees).toFixed(8))),
		numberCell(trade.fees),
		numberCell(result),
		trade.currency,
		trade.exitReason ?? '',
		trade.estimated ? 'yes' : 'no',
		trade.source,
		textCell(trade.tags.join('|')),
		textCell(trade.notes),
	].join(',')
}

export const tradesToCsv = (trades: readonly JournalTrade[]): string =>
	`\uFEFF${[HEADER.join(','), ...trades.map(line)].join('\n')}\n`
