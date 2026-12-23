import { describe, expect, it } from 'vitest'

import { formatRelative } from './moment'

describe('formatRelative', () => {
	const now = Date.UTC(2026, 11, 23, 12)

	it('speaks in the largest whole unit', () => {
		expect(formatRelative(new Date(now - 3 * 3600_000), now)).toBe('3 hours ago')
		expect(formatRelative(new Date(now + 2 * 86_400_000), now)).toBe('in 2 days')
	})

	it('calls anything under a minute now', () => {
		expect(formatRelative(new Date(now - 20_000), now)).toBe('this minute')
	})
})
