import { describe, expect, it } from 'vitest'

import { DEFAULT_PAPER_SETTINGS, newAccount } from '../state/paper-schema'
import type { PaperAccount } from '../state/paper-schema'

import type { Bar } from './bar'
import {
	applyBars,
	balanceCurve,
	cancel,
	close,
	equity,
	exposures,
	marginUsed,
	open,
	place,
	suggestedQuantity,
	summarize,
	unrealized,
} from './paper'
import type { Request } from './paper'

const settings = { ...DEFAULT_PAPER_SETTINGS, initial: 10_000, commission: 0.001, leverage: 10 }
const fresh = (): PaperAccount => newAccount(settings)
const request = (patch: Partial<Request> = {}): Request => ({
	id: 'p1',
	instrumentId: 'eur',
	symbol: 'EURUSD',
	side: 'buy',
	qty: 1000,
	...patch,
})
const bar = (time: number, start: number, top: number, bottom: number, end: number): Bar => ({
	time,
	open: start,
	high: top,
	low: bottom,
	close: end,
	volume: 1,
})
const must = (result: PaperAccount | string): PaperAccount => {
	if (typeof result === 'string') throw new Error(result)
	return result
}
const none = new Map<string, number>()

describe('paper trading', () => {
	it('opens a position, charges the commission and reserves margin', () => {
		const account = must(open(fresh(), request(), 1.1, 10, none))
		expect(account.balance).toBeCloseTo(10_000 - 1.1, 6)
		expect(marginUsed(account)).toBeCloseTo(110, 6)
		expect(equity(account, new Map([['eur', 1.2]]))).toBeCloseTo(10_000 - 1.1 + 100, 6)
	})
	it('computes short profit when the price falls', () => {
		const account = must(open(fresh(), request({ side: 'sell' }), 1.2, 10, none))
		const position = account.positions[0]
		expect(position && unrealized(position, 1.1)).toBeCloseTo(100, 6)
	})
	it('rejects bad quantities, bad levels and missing margin', () => {
		expect(open(fresh(), request({ qty: 0 }), 1, 0, none)).toBe('quantity')
		expect(open(fresh(), request({ stop: 2 }), 1, 0, none)).toBe('levels')
		expect(open(fresh(), request({ target: 0.5 }), 1, 0, none)).toBe('levels')
		expect(open(fresh(), request({ qty: 1_000_000 }), 1, 0, none)).toBe('margin')
	})
	it('closes manually and records the trade', () => {
		const opened = must(open(fresh(), request(), 1, 10, none))
		const closed = close(opened, 'p1', 1.1, 20)
		expect(closed.positions).toHaveLength(0)
		expect(closed.history[0]).toMatchObject({ pnl: expect.closeTo(100, 6), reason: 'manual' })
		expect(closed.balance).toBeCloseTo(10_000 - 1 - 1.1 + 100, 6)
	})
	it('fills a limit order when a bar trades through the price', () => {
		const placed = must(place(fresh(), request(), 'limit', 0.95, 100))
		const missed = applyBars(placed, 'eur', [bar(100, 1, 1.02, 0.97, 1)], none)
		expect(missed.positions).toHaveLength(0)
		const filled = applyBars(placed, 'eur', [bar(160, 1, 1.02, 0.94, 1)], none)
		expect(filled.orders).toHaveLength(0)
		expect(filled.positions[0]?.entry).toBe(0.95)
	})
	it('fills a stop order at the open when the bar gaps through it', () => {
		const placed = must(place(fresh(), request(), 'stop', 1.05, 100))
		const filled = applyBars(placed, 'eur', [bar(160, 1.08, 1.1, 1.07, 1.09)], none)
		expect(filled.positions[0]?.entry).toBe(1.08)
	})
	it('closes at the stop first when stop and target are both inside a bar', () => {
		const opened = must(open(fresh(), request({ stop: 0.95, target: 1.1 }), 1, 100, none))
		const result = applyBars(opened, 'eur', [bar(160, 1, 1.12, 0.9, 1)], none)
		expect(result.history[0]).toMatchObject({ reason: 'stop', exit: 0.95 })
	})
	it('closes at the target and ignores bars before the position opened', () => {
		const opened = must(open(fresh(), request({ target: 1.1 }), 1, 100, none))
		const early = applyBars(opened, 'eur', [bar(100, 1, 1.5, 0.5, 1)], none)
		expect(early.positions).toHaveLength(1)
		const hit = applyBars(opened, 'eur', [bar(160, 1, 1.12, 0.99, 1.1)], none)
		expect(hit.history[0]).toMatchObject({ reason: 'target', exit: 1.1 })
	})
	it('cancels pending orders', () => {
		const placed = must(place(fresh(), request(), 'limit', 0.9, 1))
		expect(cancel(placed, 'p1').orders).toEqual([])
	})
	it('summarises history and builds the balance curve', () => {
		let account = must(open(fresh(), request({ id: 'a' }), 1, 1, none))
		account = close(account, 'a', 1.1, 2)
		account = must(open(account, request({ id: 'b' }), 1, 3, none))
		account = close(account, 'b', 0.95, 4)
		const stats = summarize(account.history)
		expect(stats.trades).toBe(2)
		expect(stats.wins).toBe(1)
		expect(stats.winRate).toBe(50)
		expect(stats.profitFactor).toBeGreaterThan(1)
		const curve = balanceCurve(account)
		expect(curve).toHaveLength(3)
		expect(curve.at(-1)).toBeCloseTo(account.balance, 6)
	})
	it('shares exposure by notional', () => {
		let account = must(open(fresh(), request({ id: 'a' }), 1, 1, none))
		account = must(
			open(
				account,
				request({ id: 'b', instrumentId: 'gbp', symbol: 'GBPUSD', qty: 3000 }),
				1,
				1,
				none,
			),
		)
		const shares = exposures(account, none)
		expect(shares.map((item) => item.symbol)).toEqual(['GBPUSD', 'EURUSD'])
		expect(shares[0]?.share).toBeCloseTo(0.75, 6)
	})
})

describe('suggestedQuantity', () => {
	const account = newAccount()
	const noPrices = new Map<string, number>()

	it('sizes an order that the free margin can carry', () => {
		const qty = suggestedQuantity(account, noPrices, 47_000, 10)
		expect(qty).toBe(6.3)
		const filled = open(
			account,
			{ id: 'p1', instrumentId: 'btc', symbol: 'BTCUSD', side: 'buy', qty: qty ?? 0 },
			47_000,
			0,
			noPrices,
		)
		expect(typeof filled).toBe('object')
	})

	it('rounds large sizes to two significant digits', () => {
		expect(suggestedQuantity(account, noPrices, 1.08, 10)).toBe(270_000)
	})

	it('has nothing to suggest without a price', () => {
		expect(suggestedQuantity(account, noPrices, undefined, 10)).toBeUndefined()
	})
})
