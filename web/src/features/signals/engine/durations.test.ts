import { describe, expect, it } from 'vitest'

import { durationName, minutesBetween } from './durations'

describe('durationName', () => {
	it('uses the unit a person would use', () => {
		expect(durationName(1)).toBe('1 minute')
		expect(durationName(45)).toBe('45 minutes')
		expect(durationName(600)).toBe('10 hours')
		expect(durationName(4 * 1440)).toBe('4 days')
		expect(durationName(300 * 1440)).toBe('10 months')
		expect(durationName(1211 * 1440)).toBe('3.3 years')
	})

	it('measures between two moments', () => {
		expect(minutesBetween('2026-01-01T10:00:00Z', '2026-01-01T12:30:00Z')).toBe(150)
	})
})
