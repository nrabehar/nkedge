import { describe, expect, it } from 'vitest'

import { barsToCsv } from './export-csv'

describe('barsToCsv', () => {
	it('writes a header and one ISO timestamped row per bar', () => {
		const csv = barsToCsv([
			{ time: 1_767_571_200, open: 1, high: 2, low: 0.5, close: 1.5, volume: 7 },
		])
		expect(csv).toBe(
			'time,open,high,low,close,volume\n2026-01-05T00:00:00.000Z,1,2,0.5,1.5,7\n',
		)
	})
	it('keeps the header for an empty chart', () => {
		expect(barsToCsv([])).toBe('time,open,high,low,close,volume\n')
	})
})
