import { describe, expect, it } from 'vitest'

import { fadeOf, formatChange, formatPrice, movementOf, pickMiddle, traceOf } from './signal'

describe('traceOf', () => {
	it('needs two values to draw a trace', () => {
		expect(traceOf([1], 100, 30)).toBeUndefined()
	})

	it('spans the width and puts the high at the top inset', () => {
		const shape = traceOf([1, 3, 2], 100, 30)
		expect(shape?.line).toBe('M0 28 L50 2 L100 15')
		expect(shape?.head).toEqual({ x: 100, y: 15 })
		expect(shape?.area.endsWith('L100 30 L0 30 Z')).toBe(true)
	})

	it('draws a flat series through the middle', () => {
		expect(traceOf([5, 5], 10, 20)?.line).toBe('M0 10 L10 10')
	})
})

describe('movementOf', () => {
	it('measures the window from its first to its last value', () => {
		expect(movementOf([100, 120, 90, 110])).toEqual({
			first: 100,
			last: 110,
			high: 120,
			low: 90,
			ratio: 0.1,
		})
	})

	it('has nothing to say about fewer than two values', () => {
		expect(movementOf([4])).toBeUndefined()
	})
})

describe('formatting', () => {
	it('keeps six significant digits', () => {
		expect(formatPrice(41.043000000004)).toBe('41.043')
		expect(formatPrice(97234.56789)).toBe('97,234.6')
	})

	it('signs the change with a true minus', () => {
		expect(formatChange(0.01234)).toBe('+1.23%')
		expect(formatChange(-0.5)).toBe('−50.00%')
	})
})

describe('fadeOf', () => {
	it('keeps a series one bar behind fully lit', () => {
		expect(fadeOf(60, 60)).toBe(0)
		expect(fadeOf(null, 60)).toBe(0)
	})

	it('fades in proportion to the bars missed, up to fully faded', () => {
		expect(fadeOf(180, 60)).toBe(0.5)
		expect(fadeOf(6000, 60)).toBe(1)
	})
})

describe('pickMiddle', () => {
	it('picks the middle item, leaning to the start', () => {
		expect(pickMiddle(['a', 'b', 'c', 'd'])).toBe('b')
		expect(pickMiddle([])).toBeUndefined()
	})
})
