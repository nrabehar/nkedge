import { describe, expect, it } from 'vitest'

import { conditionSchema, type ConditionKind } from '../api/schemas'
import { conditionOf, draftOf, newDraft } from './condition-fields'
import { conditionText } from './condition-text'

const choices = {
	frames: [{ value: 'H1', label: '1 hour' }],
	types: [{ value: 'CURRENCIES', label: 'Currencies' }],
}
const kinds = conditionSchema.options.map((option) => option.shape.kind.value) as ConditionKind[]

describe('conditions', () => {
	it.each(kinds)('starts, reads back and describes %s', (kind) => {
		const condition = conditionOf(newDraft(kind, choices))
		expect(condition).toBeDefined()
		if (!condition) return
		expect(conditionOf(draftOf(condition))).toEqual(condition)
		expect(conditionText(condition).length).toBeGreaterThan(5)
	})

	it('refuses a missing or impossible number', () => {
		const draft = newDraft('streak', choices)
		expect(conditionOf({ ...draft, values: { ...draft.values, days: '' } })).toBeUndefined()
		expect(conditionOf({ ...draft, values: { ...draft.values, days: '1' } })).toBeUndefined()
	})

	it('says it in plain words', () => {
		expect(conditionText({ kind: 'average', days: 50, side: 'above' })).toBe(
			'above its 50 day average',
		)
		expect(conditionText({ kind: 'change', period: 'week', side: 'down', percent: 2 })).toBe(
			'fell by 2% or more over 1 week',
		)
	})
})
