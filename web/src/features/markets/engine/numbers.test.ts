import { describe, expect, it } from 'vitest'

import { liveChange, percentText, priceText, sizeText } from './numbers'

describe('numbers', () => {
	it('writes prices with the decimals the market needs', () => {
		expect(priceText(1.1)).toBe('1.10000')
		expect(priceText(155.1)).toBe('155.100')
		expect(priceText(87_000.5)).toBe('87,000.50')
	})

	it('writes a sign only when something moved', () => {
		expect(percentText(0.0123)).toBe('+1.23%')
		expect(percentText(-0.0123)).toBe('−1.23%')
		expect(percentText(-0.00001)).toBe('0.00%')
		expect(sizeText(0.0212)).toBe('2.1%')
	})

	it('moves the change with the live price', () => {
		expect(liveChange(0.1, 110, 121)).toBeCloseTo(0.21)
		expect(liveChange(0.1, 110, undefined)).toBe(0.1)
		expect(liveChange(null, 110, 121)).toBeNull()
	})
})
