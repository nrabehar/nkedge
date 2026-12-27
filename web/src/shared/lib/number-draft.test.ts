import { describe, expect, it } from 'vitest'

import { numberDraftOf, numberOf, numbersOf, type NumberField } from './number-draft'

const FIELDS: readonly NumberField<'days' | 'seconds'>[] = [
	{ key: 'days', min: 1, max: 30 },
	{ key: 'seconds', min: 0.5, max: 10, step: 0.5 },
]

describe('number draft', () => {
	it('goes from saved values to text and back', () => {
		const draft = numberDraftOf(FIELDS, { days: 3, seconds: 1.5 })
		expect(draft).toEqual({ days: '3', seconds: '1.5' })
		expect(numbersOf(FIELDS, draft)).toEqual({ days: 3, seconds: 1.5 })
	})

	it('refuses empty, out of range or partial values', () => {
		expect(numberOf(FIELDS[0]!, '')).toBeUndefined()
		expect(numberOf(FIELDS[0]!, '31')).toBeUndefined()
		expect(numberOf(FIELDS[0]!, '1.5')).toBeUndefined()
		expect(numbersOf(FIELDS, { days: '0', seconds: '1' })).toBeUndefined()
	})
})
