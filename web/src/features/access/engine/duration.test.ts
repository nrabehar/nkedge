import { describe, expect, it } from 'vitest'

import { accessCopy } from '../copy'
import { durationText, withCurrent } from './duration'

const words = accessCopy.security.units

describe('durationText', () => {
	it('uses the largest unit that stays exact', () => {
		expect(durationText(72, 'hours', words)).toBe('3 days')
		expect(durationText(1440, 'minutes', words)).toBe('1 day')
		expect(durationText(365, 'days', words)).toBe('1 year')
	})

	it('keeps the unit when a larger one would round', () => {
		expect(durationText(36, 'hours', words)).toBe('36 hours')
		expect(durationText(90, 'minutes', words)).toBe('90 minutes')
	})
})

describe('withCurrent', () => {
	it('always offers the value already saved', () => {
		expect(withCurrent([5, 10, 30], 12)).toEqual([5, 10, 12, 30])
		expect(withCurrent([5, 10], 10)).toEqual([5, 10])
	})
})
