import { describe, expect, it } from 'vitest'

import { sessionBands } from './sessions'

const hours = (start: string, count: number) =>
	Array.from({ length: count }, (_, index) => Date.parse(start) / 1000 + index * 3600)

describe('sessionBands', () => {
	it('finds the hours each place is open, daylight time included', () => {
		const winter = sessionBands(hours('2026-01-05T00:00:00Z', 24), 3600)
		expect(winter).toEqual([
			{ id: 'tokyo', from: 0, to: 8 },
			{ id: 'london', from: 8, to: 16 },
			{ id: 'newYork', from: 13, to: 21 },
		])
		const summer = sessionBands(hours('2026-07-06T00:00:00Z', 24), 3600)
		expect(summer.find((band) => band.id === 'london')).toEqual({
			id: 'london',
			from: 7,
			to: 15,
		})
	})

	it('has nothing to show on candles longer than an hour', () => {
		expect(sessionBands(hours('2026-01-05T00:00:00Z', 24), 14_400)).toEqual([])
	})
})
