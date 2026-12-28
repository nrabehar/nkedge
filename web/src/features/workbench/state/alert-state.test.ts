import { describe, expect, it } from 'vitest'

import type { AlertRule } from './alert-schema'
import { DEFAULT_STATE, deleteScript, parseState, saveScript } from './workbench-state'

const rule = (change: Partial<AlertRule> = {}): AlertRule => ({
	id: 'a',
	name: 'Level',
	instrumentId: 'i',
	symbol: 'EURUSD',
	resolution: 'H1',
	price: 'bid',
	condition: { kind: 'price', level: 1.1, direction: 'crossing' },
	trigger: 'perBar',
	message: '',
	enabled: true,
	...change,
})

describe('alerts made before they moved to the server', () => {
	it('drops the alerts of a deleted script', () => {
		const condition = { kind: 'script', scriptId: 's', source: 'alerts', params: {} } as const
		const state = {
			...saveScript(DEFAULT_STATE, { id: 's', name: 'S', source: 'x' }),
			alerts: [rule({ id: 'p' }), rule({ id: 's1', condition })],
		}
		expect(deleteScript(state, 's').alerts.map((item) => item.id)).toEqual(['p'])
	})

	it('still reads a rule with the fields of the old engine', () => {
		const stored = { ...rule(), createdAt: 1, seen: 5, reference: 1, fired: 2 }
		const parsed = parseState({
			...DEFAULT_STATE,
			alerts: [stored],
			alertLog: [],
			alertOptions: { sound: true, notify: false },
		})
		expect(parsed.alerts).toEqual([rule()])
	})
})
