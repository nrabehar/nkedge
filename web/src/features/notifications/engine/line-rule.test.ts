import { describe, expect, it } from 'vitest'

import type { ConditionOf } from '../api/alerts-api'

import { conditionOf, draftErrors, draftOf, emptyDraft } from './alert-draft'
import { firstRule, splitRule, withRule } from './line-rule'

const BASE: ConditionOf<'indicator'> = {
	kind: 'indicator',
	scriptId: 'rsi',
	scriptName: 'RSI',
	script: 'value = rsi(close, 14)\nshow value as "RSI"\n',
	libraries: {},
	params: {},
	source: 'alerts',
	price: 'bid',
}
const RSI = { name: 'RSI', code: 'value' }

describe('line rule', () => {
	it('is found again in a saved alert', () => {
		const rule = { line: RSI, direction: 'up' as const, target: undefined, value: '70' }
		const saved = withRule(BASE, rule)
		expect(saved.title).toBe('RSI rises above 70')
		expect(splitRule(saved)).toEqual({ indicator: { ...BASE, title: undefined }, rule })
	})

	it('keeps another line as the target', () => {
		const target = { name: 'Over "bought"', code: 'upper' }
		const saved = withRule(BASE, { line: RSI, direction: 'down', target, value: '' })
		expect(saved.title).toBe('RSI falls below Over  bought')
		expect(splitRule(saved).rule?.target?.code).toBe('upper')
	})

	it('leaves other scripts alone', () => {
		expect(splitRule(BASE)).toEqual({ indicator: BASE, rule: undefined })
	})

	it('asks for a value only when no line is chosen', () => {
		const set = { lines: [RSI], targets: [RSI], against: 'value', value: '' }
		const rule = firstRule(set)
		expect(rule?.target).toBeUndefined()
		const draft = {
			...emptyDraft('indicator'),
			instrumentId: 'a',
			resolution: 'H1',
			indicator: BASE,
			rule,
		}
		expect(draftErrors(draft, 0)).toEqual({ ruleValue: 'required' })
	})

	it('gives the same alert after it is opened and saved', () => {
		const condition = withRule(BASE, {
			line: RSI,
			direction: 'either',
			target: undefined,
			value: '50',
		})
		const draft = draftOf({ name: 'a', condition, instrumentId: 'a', resolution: 'H1' })
		expect(conditionOf(draft)).toEqual(condition)
	})
})
