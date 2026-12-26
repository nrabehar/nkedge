import { describe, expect, it } from 'vitest'

import { activeGroups, dayGroups } from './panel-groups'
import { makeSignal } from './test-fixtures'

describe('panel groups', () => {
	it('puts open signals before pending ones and drops empty groups', () => {
		const groups = activeGroups(
			[makeSignal({ id: 'a', state: 'pending' }), makeSignal({ id: 'b', state: 'open' })],
			{ open: 'Open', pending: 'Pending' },
		)
		expect(groups.map((group) => [group.label, group.signals.map((item) => item.id)])).toEqual([
			['Open', ['b']],
			['Pending', ['a']],
		])
		expect(activeGroups([], { open: 'Open', pending: 'Pending' })).toEqual([])
	})

	it('cuts a newest-first list into days', () => {
		const groups = dayGroups(
			[
				makeSignal({ id: 'a', signaledAt: '2026-03-02T12:00:00' }),
				makeSignal({ id: 'b', signaledAt: '2026-03-02T08:00:00' }),
				makeSignal({ id: 'c', signaledAt: '2026-03-01T12:00:00' }),
			],
			(iso) => iso.slice(0, 10),
		)
		expect(groups.map((group) => [group.label, group.signals.length])).toEqual([
			['2026-03-02', 2],
			['2026-03-01', 1],
		])
	})
})
