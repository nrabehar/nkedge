import { describe, expect, it } from 'vitest'

import { newAccount } from '../state/paper-schema'

import { drawingPlan, orderKindAt } from './drawing-plan'
import { open } from './paper'
import { allowedSides, outcomeOf, riskQuantity, roundSize } from './paper-size'

const account = newAccount({ initial: 10_000, currency: 'USD', commission: 0, leverage: 30 })
const costly = newAccount({ initial: 10_000, currency: 'USD', commission: 0.002, leverage: 30 })
const none = new Map<string, number>()

describe('riskQuantity', () => {
	it('loses the chosen share when the stop is hit', () => {
		expect(riskQuantity(account, none, { entry: 100, stop: 95 }, 1)).toEqual({
			qty: 20,
			capped: false,
		})
	})

	it('counts the fees in the loss', () => {
		const plan = { entry: 100, stop: 95 }
		const size = riskQuantity(costly, none, plan, 1)
		const { loss } = outcomeOf(costly, none, { ...plan, qty: size?.qty ?? 0 })
		expect(loss).toBeLessThanOrEqual(100)
		expect(loss).toBeGreaterThan(99)
	})

	it('stays within what the free margin can carry', () => {
		const size = riskQuantity(costly, none, { entry: 1.1, stop: 1.0999 }, 50)
		expect(size?.capped).toBe(true)
		const request = { id: 'a', instrumentId: 'eur', symbol: 'EURUSD', side: 'buy' as const }
		expect(typeof open(costly, { ...request, qty: size?.qty ?? 0 }, 1.1, 0, none)).toBe(
			'object',
		)
	})

	it('has no size without a distance to the stop', () => {
		expect(riskQuantity(account, none, { entry: 100, stop: 100 }, 1)).toBeUndefined()
	})
})

describe('outcomeOf', () => {
	it('compares the gain with the loss', () => {
		expect(outcomeOf(account, none, { entry: 100, qty: 20, stop: 95, target: 110 })).toEqual({
			loss: 100,
			lossPercent: 1,
			lossFees: 0,
			gain: 200,
			ratio: 2,
		})
	})

	it('says nothing about a level that is not set', () => {
		expect(outcomeOf(account, none, { entry: 100, qty: 20 })).toEqual({})
	})
})

describe('allowedSides', () => {
	it('keeps the side the levels describe', () => {
		expect(allowedSides(100, 95, 110)).toEqual({ buy: true, sell: false })
		expect(allowedSides(100, 105, undefined)).toEqual({ buy: false, sell: true })
		expect(allowedSides(100, 95, 90)).toEqual({ buy: false, sell: false })
	})
})

describe('roundSize', () => {
	it('rounds down to the digits asked for', () => {
		expect(roundSize(1_234_567, 3)).toBe(1_230_000)
		expect(roundSize(0.012_39, 3)).toBe(0.0123)
		expect(roundSize(0, 3)).toBeUndefined()
	})
})

describe('drawingPlan', () => {
	it('reads the side and the levels of a position drawing', () => {
		const anchors = { entry: [1, 100.004], stop: [1, 104], target: [1, 90] } as const
		expect(drawingPlan(anchors, 2)).toEqual({ side: 'sell', entry: 100, stop: 104, target: 90 })
		expect(drawingPlan({ from: [1, 2] }, 2)).toBeUndefined()
	})

	it('waits below the price to buy cheaper and above it to follow a rise', () => {
		expect(orderKindAt('buy', 99, 100)).toBe('limit')
		expect(orderKindAt('buy', 101, 100)).toBe('stop')
		expect(orderKindAt('sell', 101, 100)).toBe('limit')
		expect(orderKindAt('sell', 99, 100)).toBe('stop')
	})
})
