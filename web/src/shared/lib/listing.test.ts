import { describe, expect, it } from 'vitest'

import { matchesText, showsFilters } from './listing'

describe('showsFilters', () => {
	it('stays out of the way while every row fits on one screen', () => {
		expect(showsFilters(0, false)).toBe(false)
		expect(showsFilters(10, false)).toBe(false)
		expect(showsFilters(11, false)).toBe(true)
	})

	it('stays visible while a filter is active, even with no result', () => {
		expect(showsFilters(0, true)).toBe(true)
	})
})

describe('matchesText', () => {
	it('finds every typed word in any order', () => {
		expect(matchesText('Manage economic data', 'data man')).toBe(true)
		expect(matchesText('Manage economic data', 'data price')).toBe(false)
	})

	it('accepts an empty search', () => {
		expect(matchesText('Anything', '  ')).toBe(true)
	})
})
