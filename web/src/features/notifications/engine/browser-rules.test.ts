import { expect, it } from 'vitest'

import { alertOfRule, type BrowserRule } from './browser-rules'

const rule: BrowserRule = {
	name: 'Level',
	instrumentId: 'a',
	resolution: 'H1',
	price: 'bid',
	condition: { kind: 'price', level: 1.1, direction: 'up' },
	trigger: 'perBar',
	message: '',
	enabled: true,
}

it('moves a price rule without losing anything', () => {
	expect(alertOfRule(rule, () => undefined)).toEqual({
		name: 'Level',
		instrumentId: 'a',
		resolution: 'H1',
		message: '',
		enabled: true,
		trigger: 'perBar',
		condition: { kind: 'price', level: 1.1, direction: 'up', price: 'bid' },
	})
})

it('carries the script of an indicator rule and skips a missing one', () => {
	const scripted: BrowserRule = {
		...rule,
		condition: { kind: 'script', scriptId: 's', source: 'alerts', params: { length: 5 } },
	}
	expect(alertOfRule(scripted, () => undefined)).toBeUndefined()
	const moved = alertOfRule(scripted, () => ({ name: 'RSI', source: 'code', libraries: {} }))
	expect(moved?.trigger).toBe('always')
	expect(moved?.condition).toMatchObject({ kind: 'indicator', script: 'code', scriptName: 'RSI' })
})
