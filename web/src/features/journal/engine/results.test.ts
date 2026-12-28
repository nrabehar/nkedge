import { describe, expect, it } from 'vitest'

import {
	balanceCurve,
	breakdown,
	monthCells,
	ownVersusSignals,
	statsOf,
	verdictOf,
	winRange,
} from './results'
import { resultRow } from './test-fixtures'

const rows = [100, 200, -50, -100, -50, 300].map((result, index) =>
	resultRow({ id: String(index), result }),
)

describe('statistics', () => {
	const stats = statsOf(rows, 1000)

	it('measures wins, losses and expectancy', () => {
		expect(stats).toMatchObject({
			trades: 6,
			wins: 3,
			losses: 3,
			winRate: 0.5,
			net: 400,
			averageWin: 200,
			bestStreak: 2,
			worstStreak: 3,
			profitFactor: 3,
			maxDrawdown: 200,
		})
		expect(stats.averageLoss).toBeCloseTo(-66.67, 1)
		expect(stats.expectancy).toBeCloseTo(66.67, 1)
		expect(stats.averageR).toBeCloseTo(0.667, 2)
		expect(stats.maxDrawdownPercent).toBeCloseTo((200 / 1300) * 100)
	})

	it('gives the share of wins as a range', () => {
		const [low, high] = winRange(3, 6)
		expect(low).toBeCloseTo(0.188, 2)
		expect(high).toBeCloseTo(0.812, 2)
		expect(winRange(0, 0)).toEqual([0, 1])
	})

	it('concludes only with enough trades and a clear average', () => {
		expect(verdictOf(stats, 30)).toBe('few')
		expect(verdictOf(stats, 5)).toBe('unclear')
		const sure = Array.from({ length: 40 }, (_, index) =>
			resultRow({ result: 50 + (index % 3) }),
		)
		expect(verdictOf(statsOf(sure, 1000), 30)).toBe('winning')
		const bad = sure.map((row) => ({ ...row, result: -row.result }))
		expect(verdictOf(statsOf(bad, 1000), 30)).toBe('losing')
	})

	it('survives an empty journal', () => {
		expect(statsOf([], 1000)).toMatchObject({ trades: 0, net: 0, expectancy: 0 })
	})

	it('follows the balance and its falls', () => {
		expect(balanceCurve(rows, 1000).map((point) => point.balance)).toEqual([
			1100, 1300, 1250, 1150, 1100, 1400,
		])
	})
})

describe('groups', () => {
	it('ranks markets by result and counts a trade once per tag', () => {
		const mixed = [
			resultRow({ result: -10, tags: ['news', 'late'] }),
			resultRow({ symbol: 'GOLD', result: 30, tags: ['news'] }),
		]
		expect(breakdown(mixed, 'market').map((group) => group.key)).toEqual(['GOLD', 'EURUSD'])
		expect(breakdown(mixed, 'tag')).toEqual([
			{ key: 'news', trades: 2, wins: 1, net: 20 },
			{ key: 'late', trades: 1, wins: 0, net: -10 },
		])
	})

	it('separates signals from own ideas', () => {
		const signal = resultRow({ source: 'signal', model: 'Trend' })
		const { own, signals } = ownVersusSignals([signal, resultRow({ source: 'import' })])
		expect([own.length, signals.length]).toEqual([1, 1])
		expect(breakdown([signal], 'origin')[0]?.key).toBe('signal:Trend')
	})

	it('puts each day in a month that starts on Monday', () => {
		const cells = monthCells(
			[resultRow({ exitAt: new Date(2026, 2, 10, 12).toISOString(), result: 5 })],
			new Date(2026, 2, 1),
		)
		expect(cells).toHaveLength(42)
		expect(cells[0]).toMatchObject({ day: '2026-02-23', inMonth: false })
		expect(cells.find((cell) => cell.day === '2026-03-10')).toMatchObject({ net: 5, trades: 1 })
	})
})
