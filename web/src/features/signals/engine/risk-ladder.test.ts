import { describe, expect, it } from 'vitest'

import { riskLadder } from './risk-ladder'
import { makeSignal } from './test-fixtures'

describe('riskLadder', () => {
	it('puts the stop on the left and the target on the right for a long', () => {
		const ladder = riskLadder(makeSignal({ entryPrice: 100, stop: 98, target: 104 }))
		expect(ladder).toMatchObject({ stop: 0, target: 1, reward: 2 })
		expect(ladder?.entry).toBeCloseTo(1 / 3)
	})

	it('mirrors a short so losses still sit on the left', () => {
		const ladder = riskLadder(
			makeSignal({ side: 'short', entryPrice: 100, stop: 101, target: 97, exitPrice: 99 }),
		)
		expect(ladder).toMatchObject({ stop: 0, target: 1, reward: 3 })
		expect(ladder?.exit).toBeCloseTo(0.5)
	})

	it('uses the order price while the order rests', () => {
		expect(riskLadder(makeSignal({ orderPrice: 50, stop: 49 }))).toMatchObject({
			stop: 0,
			entry: 1,
			target: undefined,
			reward: undefined,
		})
	})

	it('has nothing to draw without a price or levels', () => {
		expect(riskLadder(makeSignal())).toBeUndefined()
		expect(riskLadder(makeSignal({ entryPrice: 10 }))).toBeUndefined()
	})
})
