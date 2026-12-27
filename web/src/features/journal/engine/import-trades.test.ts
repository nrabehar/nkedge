import { describe, expect, it } from 'vitest'

import type { JournalTrade } from '../api/journal-api'
import { tradesToCsv } from './export-csv'
import { detectTable, type DetectedTable } from './import-columns'
import { guessDateOrder, parseDate, parseNumber, parseTrades, unitsPerLot } from './import-trades'
import { decodeFile, readTable } from './table-reader'
import { position } from './test-fixtures'

const read = (text: string): DetectedTable => {
	const table = detectTable(readTable(text))
	if (!table) throw new Error('no table')
	return table
}
const parse = (text: string, zone = 0) => {
	const table = read(text)
	return parseTrades(table, {
		columns: table.columns,
		zone,
		dateOrder: guessDateOrder(table),
	})
}

const MT5 = `<table><tr><td colspan="14"><b>Positions</b></td></tr>
<tr><td><b>Time</b></td><td><b>Position</b></td><td>Symbol</td><td>Type</td><td class="hidden" colspan="8"></td><td>Volume</td><td>Price</td><td>S / L</td><td>T / P</td><td>Time</td><td>Price</td><td>Commission</td><td>Swap</td><td colspan="2">Profit</td></tr>
<tr><td>2026.01.05 10:00:00</td><td>123</td><td>EURUSD</td><td>sell</td><td class="hidden" colspan="8"></td><td>0.10</td><td>1.10000</td><td>1.10500</td><td></td><td>2026.01.05 12:00:00</td><td>1.09000</td><td>-0.70</td><td>-0.10</td><td colspan="2">1 100.00</td></tr>
<tr><td colspan="14"><b>Orders</b></td></tr>
<tr><td>2026.01.05 10:00:00</td><td>124</td><td>EURUSD</td><td>buy limit</td><td>0.10</td><td>1.1</td></tr></table>`

const MT4 = [
	'Ticket\tOpen Time\tType\tSize\tItem\tPrice\tS / L\tT / P\tClose Time\tPrice\tCommission\tTaxes\tSwap\tProfit',
	'1\t2026.01.01 00:00:00\tbalance\tDeposit\t\t\t\t\t\t\t\t\t\t5000.00',
	'2\t2026.01.05 10:00:00\tbuy\t0.50\txauusd\t2000.00\t0.00\t2050.00\t2026.01.06 10:00:00\t2010.00\t0.00\t0.00\t-1.50\t500.00',
].join('\n')

const CTRADER = `ID,Symbol,Opening direction,Opening time,Closing time,Entry price,Closing price,Closing Quantity,Swap,Commissions,Gross USD,Net USD
77,GBPUSD,Buy,13/01/2026 08:00:00.000,13/01/2026 09:30:00.000,1.25,1.26,0.10 Lots,0,-0.6,100,99.4`

describe('broker files', () => {
	it('reads the positions of a MetaTrader 5 report and nothing else', () => {
		expect(read(MT5).format).toBe('mt5')
		const { trades, skipped } = parse(MT5, 120)
		expect(trades).toHaveLength(1)
		expect(trades[0]).toMatchObject({
			externalId: 'mt5:123',
			symbol: 'EURUSD',
			side: 'short',
			size: 0.1,
			contractSize: 100_000,
			entryAt: '2026-01-05T08:00:00.000Z',
			entryPrice: 1.1,
			stop: 1.105,
			target: null,
			exitPrice: 1.09,
			profit: 1100,
		})
		expect(trades[0]?.fees).toBeCloseTo(0.8)
		expect(skipped.not_trade).toBe(2)
	})

	it('skips deposits in a MetaTrader 4 statement', () => {
		const { trades, skipped } = parse(MT4)
		expect(trades).toHaveLength(1)
		expect(trades[0]).toMatchObject({
			externalId: 'mt4:2',
			contractSize: 100,
			stop: null,
			target: 2050,
			fees: 1.5,
			profit: 500,
		})
		expect(skipped).toEqual({ not_trade: 1 })
	})

	it('reads a cTrader history with day first dates', () => {
		expect(read(CTRADER).format).toBe('ctrader')
		expect(parse(CTRADER).trades[0]).toMatchObject({
			side: 'long',
			size: 0.1,
			entryAt: '2026-01-13T08:00:00.000Z',
			profit: 100,
			fees: 0.6,
		})
	})

	it.each(['Gross €', 'Gross EUR', 'Gross'])('reads the profit under %s', (title) => {
		const { trades } = parse(CTRADER.replace('Gross USD', title))
		expect(trades[0]?.profit).toBe(100)
	})

	it('guesses the columns of any other file', () => {
		const table = read(
			'Date;Ticker;Direction;Qty;Entry;Exit;Close date;P&L\n01/14/2026;AAPL;Long;10;190,5;192;01/15/2026;15',
		)
		expect(table.format).toBe('other')
		expect(guessDateOrder(table)).toBe('month')
		expect(
			parseTrades(table, { columns: table.columns, zone: 0, dateOrder: 'month' }).trades[0],
		).toMatchObject({ symbol: 'AAPL', entryPrice: 190.5, exitPrice: 192, profit: 15 })
	})

	it('finds nothing in a file that is not a history', () => {
		expect(detectTable(readTable('hello\nworld'))).toBeUndefined()
	})

	it('decodes the encoding MetaTrader uses', () => {
		const bytes = new Uint8Array([0xff, 0xfe, 0x54, 0, 0x69, 0])
		expect(decodeFile(bytes)).toBe('Ti')
	})
})

describe('cells', () => {
	it('reads numbers written in both styles', () => {
		expect(parseNumber('1 234,56')).toBe(1234.56)
		expect(parseNumber('1,234.56')).toBe(1234.56)
		expect(parseNumber('1.234,56')).toBe(1234.56)
		expect(parseNumber('−12.5')).toBe(-12.5)
		expect(parseNumber('(12.5)')).toBe(-12.5)
		expect(parseNumber('-$3')).toBe(-3)
		expect(parseNumber('0.10 Lots')).toBe(0.1)
		expect(parseNumber('abc')).toBeUndefined()
	})

	it('refuses impossible dates', () => {
		const options = { zone: 0, dateOrder: 'day' } as const
		expect(parseDate('31/12/2025 23:59', options)).toBe('2025-12-31T23:59:00.000Z')
		expect(parseDate('12/31/2025', options)).toBeUndefined()
		expect(parseDate('1/2/2026 1:05 PM', options)).toBe('2026-02-01T13:05:00.000Z')
	})

	it('knows the usual lot of each market', () => {
		expect(unitsPerLot('EURUSD.pro', 'mt5')).toBe(100_000)
		expect(unitsPerLot('BTCUSD', 'mt5')).toBe(1)
		expect(unitsPerLot('EURUSD', 'other')).toBe(1)
	})
})

describe('export', () => {
	const trade: JournalTrade = {
		...position(),
		status: 'closed',
		exitAt: '2026-03-02T12:00:00.000Z',
		exitPrice: 110,
		result: 18,
		fees: 2,
		notes: '=SUM(A1), "quoted"',
		tags: ['a', 'b'],
	}

	it('can be imported again without loss', () => {
		const text = tradesToCsv([trade])
		expect(text).toContain(`"'=SUM(A1), ""quoted"""`)
		const table = read(text)
		expect(table.format).toBe('nkedge')
		expect(parse(text).trades[0]).toMatchObject({
			externalId: 'nkedge:p',
			symbol: 'EURUSD',
			entryAt: trade.entryAt,
			exitAt: trade.exitAt,
			profit: 20,
			fees: 2,
			tags: ['a', 'b'],
		})
	})
})

describe('broker time', () => {
	it('follows the winter and summer hours of MetaTrader servers', () => {
		const options = { zone: 'broker', dateOrder: 'day' } as const
		expect(parseDate('2026.01.15 10:00:00', options)).toBe('2026-01-15T08:00:00.000Z')
		expect(parseDate('2026.07.15 10:00:00', options)).toBe('2026-07-15T07:00:00.000Z')
	})
})
