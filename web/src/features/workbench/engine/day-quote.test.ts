import { describe, expect, it } from 'vitest'

import { dayQuote } from './day-quote'

const HOUR = 3600
const DAY = 24 * HOUR
const bar = (time: number, close: number) => ({
	time,
	open: close,
	high: close,
	low: close,
	close,
	volume: 1,
})

describe('dayQuote', () => {
	it('compares the live price with the last close of an earlier day, even after a weekend', () => {
		const quote = dayQuote(
			[bar(10 * DAY - 2 * HOUR, 99), bar(10 * DAY - HOUR, 100), bar(13 * DAY + HOUR, 98)],
			'UTC',
		)
		expect(quote).toEqual({ last: 98, change: -2, percent: -2 })
	})

	it('has nothing to say without prices', () => {
		expect(dayQuote([], 'UTC')).toBeUndefined()
	})
})
