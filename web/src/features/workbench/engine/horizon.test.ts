import { describe, expect, it } from 'vitest'

import { bandAt, barSigma, INNER_SIGMA, OUTER_SIGMA } from './horizon'

const alternating = (count: number, base: number, factor: number): number[] =>
	Array.from({ length: count }, (_, index) => (index % 2 === 0 ? base : base * factor))

describe('barSigma', () => {
	it('is the sample deviation of the log returns', () => {
		const closes = [100, 110, 100]
		const up = Math.log(1.1)
		const down = Math.log(100 / 110)
		const mean = (up + down) / 2
		const expected = Math.sqrt((up - mean) ** 2 + (down - mean) ** 2)
		expect(barSigma(closes)).toBeCloseTo(expected, 12)
	})

	it('needs at least two returns and a moving price', () => {
		expect(barSigma([100, 101])).toBeUndefined()
		expect(barSigma([100, 100, 100])).toBeUndefined()
	})

	it('only reads the lookback window', () => {
		const calm = Array.from({ length: 50 }, () => 100)
		const wild = alternating(5, 100, 1.5)
		expect(barSigma([...wild, ...calm], 20)).toBeUndefined()
	})
})

describe('bandAt', () => {
	it('starts at the origin and widens with the square root of time', () => {
		expect(bandAt(100, 0.01, INNER_SIGMA, 0)).toEqual({ upper: 100, lower: 100 })
		const four = bandAt(100, 0.01, INNER_SIGMA, 4)
		expect(four.upper).toBeCloseTo(100 * Math.exp(0.02), 10)
		expect(four.lower).toBeCloseTo(100 * Math.exp(-0.02), 10)
	})

	it('puts the outer band twice as far as the inner one in log space', () => {
		const inner = bandAt(50, 0.02, INNER_SIGMA, 9)
		const outer = bandAt(50, 0.02, OUTER_SIGMA, 9)
		expect(Math.log(outer.upper / 50)).toBeCloseTo(2 * Math.log(inner.upper / 50), 10)
		expect(outer.lower).toBeLessThan(inner.lower)
	})

	it('treats a negative distance as the origin', () => {
		expect(bandAt(10, 0.5, OUTER_SIGMA, -3)).toEqual({ upper: 10, lower: 10 })
	})
})
