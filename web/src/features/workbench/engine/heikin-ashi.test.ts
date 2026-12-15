import { describe, expect, it } from 'vitest'

import { heikinAshi } from './heikin-ashi'

describe('heikinAshi', () => {
	it('seeds the first bar and chains the next ones', () => {
		const result = heikinAshi([
			{ time: 1, open: 10, high: 14, low: 9, close: 12, volume: 5 },
			{ time: 2, open: 12, high: 16, low: 11, close: 15, volume: 6 },
		])
		expect(result[0]).toEqual({ time: 1, open: 11, high: 14, low: 9, close: 11.25, volume: 5 })
		expect(result[1]?.open).toBe((11 + 11.25) / 2)
		expect(result[1]?.close).toBe((12 + 16 + 11 + 15) / 4)
		expect(result[1]?.high).toBe(16)
	})

	it('returns nothing for no bars', () => {
		expect(heikinAshi([])).toEqual([])
	})
})
