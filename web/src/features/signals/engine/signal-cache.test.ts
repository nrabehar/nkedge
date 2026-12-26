import { describe, expect, it } from 'vitest'

import { isActive, mergeSignal } from './signal-cache'
import { makeSignal } from './test-fixtures'

const signal = (id: string, signaledAt: string, state = 'pending') =>
	makeSignal({ id, signaledAt, state })

describe('mergeSignal', () => {
	it('puts a new signal first', () => {
		const list = [signal('a', '2026-01-01T10:00:00Z')]
		const merged = mergeSignal(list, signal('b', '2026-01-01T11:00:00Z'))
		expect(merged.map((item) => item.id)).toEqual(['b', 'a'])
	})

	it('replaces a changed signal in place', () => {
		const list = [signal('b', '2026-01-01T11:00:00Z'), signal('a', '2026-01-01T10:00:00Z')]
		const merged = mergeSignal(list, signal('a', '2026-01-01T10:00:00Z', 'closed'))
		expect(merged.map((item) => [item.id, item.state])).toEqual([
			['b', 'pending'],
			['a', 'closed'],
		])
	})

	it('keeps the list within its limit', () => {
		const list = [signal('a', '2026-01-01T10:00:00Z')]
		expect(mergeSignal(list, signal('b', '2026-01-01T11:00:00Z'), 1)).toHaveLength(1)
	})
})

describe('isActive', () => {
	it('treats pending and open signals as active', () => {
		expect(isActive(signal('a', '2026-01-01T10:00:00Z', 'open'))).toBe(true)
		expect(isActive(signal('a', '2026-01-01T10:00:00Z', 'closed'))).toBe(false)
	})
})
