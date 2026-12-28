import { describe, expect, it } from 'vitest'

import { distancePercent, ladderOf, summarizeOpen, withQuote } from './position-live'
import { position } from './test-fixtures'

const at = Date.parse('2026-03-02T10:05:00.000Z')

describe('live position', () => {
	it('uses the price a close would get', () => {
		const quotes = new Map([['i', { bid: 110, ask: 112, at }]])
		expect(withQuote(position(), quotes).openResult).toBe(20)
		expect(withQuote(position({ side: 'short' }), quotes).openResult).toBe(-24)
	})

	it('ignores an older quote and keeps an unknown result unknown', () => {
		const old = new Map([['i', { bid: 1, ask: 1, at: at - 3_600_000 }]])
		expect(withQuote(position(), old).openResult).toBe(10)
		const quotes = new Map([['i', { bid: 110, ask: 112, at }]])
		expect(withQuote(position({ moneyPerPoint: null }), quotes).openResult).toBeNull()
	})

	it('always draws the stop on the losing side', () => {
		expect(ladderOf(position())).toMatchObject({ stop: 0, target: 1 })
		expect(ladderOf(position({ side: 'short', stop: 120, target: 90 }))).toMatchObject({
			stop: 0,
			target: 1,
		})
		expect(ladderOf(position({ stop: null, target: null, bid: null }))).toBeUndefined()
	})

	it('measures what is left before a level', () => {
		expect(distancePercent(position({ bid: 100 }), 90)).toBe(10)
		expect(distancePercent(position(), null)).toBeUndefined()
	})

	it('never adds unknown results silently', () => {
		const open = [position(), position({ openResult: null, stop: null, stopResult: null })]
		expect(summarizeOpen(open)).toEqual({ result: 10, unknown: 1, risk: 20, withoutStop: 1 })
	})
})
