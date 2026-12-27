import { describe, expect, it } from 'vitest'

import { tradeWindows } from './trade-window'

const now = Date.parse('2026-12-27T12:00:00Z')

describe('trade windows', () => {
	it('starts with the smallest frame that keeps the trade readable', () => {
		const [first, second] = tradeWindows('2026-12-20T10:00:00Z', '2026-12-20T14:00:00Z', now)
		expect(first?.resolution).toBe('M5')
		expect(second?.resolution).toBe('M15')
	})

	it('shows some time before and after, never the future', () => {
		const [first] = tradeWindows('2026-12-27T11:30:00Z', null, now)
		expect(first).toEqual({
			resolution: 'M1',
			from: '2026-12-27T11:05:00.000Z',
			to: '2026-12-27T12:00:00.000Z',
		})
	})

	it('falls back to days for a trade held for years', () => {
		const windows = tradeWindows('2020-01-01T00:00:00Z', '2026-01-01T00:00:00Z', now)
		expect(windows.map((window) => window.resolution)).toEqual(['D1'])
	})
})
