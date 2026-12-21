import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { previousDayClose } from './day-change'

const HOUR = 3600
const DAY = 24 * HOUR
const START = Date.UTC(2025, 8, 29) / 1000

const bar = (time: number, close: number): Bar => ({
	time,
	open: close,
	high: close,
	low: close,
	close,
	volume: 1,
})

const bars = [
	bar(START + 20 * HOUR, 100),
	bar(START + 23 * HOUR, 101),
	bar(START + DAY + 1 * HOUR, 102),
	bar(START + DAY + 5 * HOUR, 103),
	bar(START + 2 * DAY + 2 * HOUR, 104),
]

describe('previousDayClose', () => {
	it('returns the last close before the day of the hovered bar', () => {
		expect(previousDayClose(bars, START + DAY + 5 * HOUR, 'UTC')).toBe(101)
		expect(previousDayClose(bars, START + 2 * DAY + 2 * HOUR, 'UTC')).toBe(103)
	})

	it('uses the latest bar when nothing is hovered', () => {
		expect(previousDayClose(bars, undefined, 'UTC')).toBe(103)
	})

	it('has no previous close on the first day', () => {
		expect(previousDayClose(bars, START + 20 * HOUR, 'UTC')).toBeUndefined()
	})

	it('moves the day boundary with the timezone', () => {
		expect(previousDayClose(bars, START + DAY + 1 * HOUR, 'Africa/Nairobi')).toBe(100)
	})

	it('copes with no bars', () => {
		expect(previousDayClose([], undefined, 'UTC')).toBeUndefined()
	})
})
