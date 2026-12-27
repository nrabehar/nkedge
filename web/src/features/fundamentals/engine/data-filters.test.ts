import { describe, expect, it } from 'vitest'

import { rangeWindow, revised, viewForSource } from './data-filters'

describe('data filters', () => {
	const now = Date.parse('2026-12-27T15:30:00Z')

	it('turns a period into a time window', () => {
		expect(rangeWindow('past', now)).toEqual({
			from: '2026-12-20T00:00:00.000Z',
			to: '2026-12-27T15:30:00.000Z',
		})
		expect(rangeWindow('upcoming', now)).toEqual({
			from: '2026-12-27T15:30:00.000Z',
			to: '2027-01-04T00:00:00.000Z',
		})
		expect(rangeWindow('month', now).from).toBe('2026-11-27T00:00:00.000Z')
	})

	it('flags releases whose actual changed after the first print', () => {
		expect(revised({ actual: 2.1, firstActual: 2 })).toBe(true)
		expect(revised({ actual: 2, firstActual: 2 })).toBe(false)
		expect(revised({ actual: null, firstActual: null })).toBe(false)
	})

	it('opens the view that matches what a source collects', () => {
		expect(viewForSource('documents')).toBe('documents')
		expect(viewForSource('series')).toBe('series')
		expect(viewForSource(null)).toBe('releases')
	})
})
