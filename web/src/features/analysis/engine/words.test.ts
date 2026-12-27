import { describe, expect, it } from 'vitest'

import { frameName, horizonName, priceDecimals } from './words'

describe('price precision', () => {
	it('keeps enough digits to tell two currency levels apart', () => {
		expect([0.65161, 157.2, 3636.8].map(priceDecimals)).toEqual([5, 3, 2])
	})
})

describe('time words', () => {
	it('names candle lengths and delays', () => {
		expect(frameName('M15')).toBe('15 minutes')
		expect(frameName('H1')).toBe('1 hour')
		expect(frameName('X9Z')).toBe('X9Z')
		expect(horizonName(240)).toBe('4 hours')
		expect(horizonName(1440)).toBe('1 day')
		expect(horizonName(90)).toBe('90 minutes')
	})
})
