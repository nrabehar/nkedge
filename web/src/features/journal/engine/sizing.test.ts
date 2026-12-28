import { describe, expect, it } from 'vitest'

import {
	levelProblems,
	planMoney,
	riskWarnings,
	roundDown,
	sizeForRisk,
	type TradePlan,
} from './sizing'
import { context } from './test-fixtures'

const plan: TradePlan = {
	side: 'long',
	entry: 100,
	stop: 95,
	target: 115,
	size: 20,
	contractSize: 1,
	rate: 1,
}
const kinds = (warnings: { kind: string }[]) => warnings.map((warning) => warning.kind)

describe('position size', () => {
	it('loses the chosen share when the stop is hit', () => {
		expect(sizeForRisk(plan, 10_000, 1)).toBe(20)
		expect(sizeForRisk({ ...plan, contractSize: 100, rate: 0.5 }, 10_000, 1)).toBe(0.4)
	})

	it('rounds down so the risk is never above the choice', () => {
		expect(roundDown(33.3333)).toBe(33.3)
		expect(roundDown(0.0123456)).toBe(0.0123)
		expect(roundDown(123_456)).toBe(123_000)
		expect(roundDown(0)).toBe(0)
	})

	it('gives no size without a stop, a rate or a valid distance', () => {
		expect(sizeForRisk({ ...plan, stop: undefined }, 10_000, 1)).toBeUndefined()
		expect(sizeForRisk({ ...plan, rate: null }, 10_000, 1)).toBeUndefined()
		expect(sizeForRisk({ ...plan, stop: 101 }, 10_000, 1)).toBeUndefined()
	})

	it('tells what can be lost and won', () => {
		expect(planMoney(plan, 10_000)).toEqual({ risk: 100, gain: 300, reward: 3, riskPercent: 1 })
		expect(planMoney({ ...plan, side: 'short', stop: 105, target: 90 }, 10_000)).toMatchObject({
			risk: 100,
			gain: 200,
		})
	})

	it('spots levels on the wrong side', () => {
		expect(levelProblems(plan)).toEqual([])
		expect(levelProblems({ ...plan, side: 'short' })).toEqual(['stop', 'target'])
	})
})

describe('warnings before opening', () => {
	it('stays quiet when every limit holds', () => {
		expect(riskWarnings(plan, context())).toEqual([])
	})

	it('flags a trade above the personal maximum', () => {
		expect(riskWarnings({ ...plan, size: 60 }, context())).toEqual([
			{ kind: 'trade_risk', percent: 3, limit: 2 },
		])
	})

	it('adds the day and the open positions', () => {
		const other = { tradeId: 't', symbol: 'GOLD', side: 'long', correlation: null } as const
		expect(kinds(riskWarnings(plan, context({ dayResult: -300 })))).toEqual(['day_loss'])
		expect(kinds(riskWarnings(plan, context({ dayResult: -250 })))).toEqual(['day_loss_next'])
		expect(kinds(riskWarnings(plan, context({ others: [{ ...other, risk: 450 }] })))).toEqual([
			'open_risk',
		])
		expect(kinds(riskWarnings(plan, context({ others: [{ ...other, risk: null }] })))).toEqual([
			'unlimited',
		])
	})

	it('counts opposite markets as the same bet when the sides are opposite', () => {
		const others = [
			{ tradeId: '1', symbol: 'GBPUSD', side: 'long', risk: 0, correlation: 0.9 },
			{ tradeId: '2', symbol: 'USDCHF', side: 'short', risk: 0, correlation: -0.8 },
			{ tradeId: '3', symbol: 'GOLD', side: 'long', risk: 0, correlation: 0.2 },
		] as const
		expect(riskWarnings(plan, context({ others: [...others] }))).toEqual([
			{ kind: 'same_bet', symbols: ['GBPUSD', 'USDCHF'], limit: 2 },
		])
		expect(
			riskWarnings(
				{ ...plan, side: 'short', stop: 105, target: 90 },
				context({ others: [...others] }),
			),
		).toEqual([])
	})

	it('names what it cannot compute', () => {
		expect(kinds(riskWarnings({ ...plan, stop: undefined, rate: null }, context()))).toEqual([
			'no_stop',
			'no_rate',
		])
	})
})
