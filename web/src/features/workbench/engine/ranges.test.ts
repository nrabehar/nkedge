import { describe, expect, it } from 'vitest'

import { rangeStart } from './ranges'

const LAST = Date.UTC(2026, 11, 16, 10, 0, 0) / 1000

describe('rangeStart', () => {
	it('counts back from the last bar', () => {
		expect(rangeStart('1D', LAST)).toBe(LAST - 86_400)
		expect(rangeStart('5D', LAST)).toBe(LAST - 5 * 86_400)
		expect(rangeStart('1Y', LAST)).toBe(LAST - 365 * 86_400)
	})
	it('starts the year for YTD', () => {
		expect(rangeStart('YTD', LAST)).toBe(Date.UTC(2026, 0, 1) / 1000)
	})
	it('covers everything for All', () => {
		expect(rangeStart('All', LAST)).toBeUndefined()
	})
})
