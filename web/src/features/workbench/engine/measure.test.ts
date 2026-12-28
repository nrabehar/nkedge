import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { durationText, measure } from './measure'

const bars: Bar[] = Array.from({ length: 5 }, (_, index) => ({
	time: index * 3600 + (index > 3 ? 172_800 : 0),
	open: 100,
	high: 101,
	low: 99,
	close: 100,
	volume: 10,
}))

describe('measure', () => {
	it('reads price, bars, time and volume between two points', () => {
		expect(measure(bars, 3600, { index: 1, price: 100 }, { index: 3, price: 98 })).toEqual({
			change: -2,
			percent: -2,
			bars: 2,
			seconds: 7200,
			volume: 30,
			direction: 'down',
		})
	})

	it('counts the time a closed market really took', () => {
		expect(
			measure(bars, 3600, { index: 3, price: 100 }, { index: 4, price: 100 }).seconds,
		).toBe(176_400)
	})

	it('falls back to the bar length past the last bar', () => {
		expect(
			measure(bars, 3600, { index: 4, price: 100 }, { index: 9, price: 101 }).seconds,
		).toBe(18_000)
	})
})

describe('durationText', () => {
	it('keeps the two largest units', () => {
		expect(durationText(176_400)).toBe('2 d 1 h')
		expect(durationText(86_400)).toBe('1 d')
		expect(durationText(5400)).toBe('1 h 30 min')
		expect(durationText(0)).toBe('0 min')
	})
})
