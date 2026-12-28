import { describe, expect, it } from 'vitest'

import { alertOf, draftErrors, draftOf, emptyDraft, withKind } from './alert-draft'

const NOW = Date.UTC(2026, 11, 27)

describe('alert draft', () => {
	it('asks for the market and the level of a price alert', () => {
		expect(draftErrors(emptyDraft('price'), NOW)).toEqual({
			instrumentId: 'required',
			level: 'required',
		})
	})

	it('needs an interval only when bars matter', () => {
		const draft = { ...emptyDraft('price'), instrumentId: 'a', level: '1.2' }
		expect(draftErrors(draft, NOW)).toEqual({})
		expect(draftErrors({ ...draft, trigger: 'perBar' }, NOW)).toEqual({
			resolution: 'required',
		})
	})

	it('refuses an end in the past and a number out of range', () => {
		const draft = {
			...emptyDraft('silence'),
			silentMinutes: '1',
			end: 'date' as const,
			endsAt: '2020-01-01T00:00',
		}
		expect(draftErrors(draft, NOW)).toEqual({ silentMinutes: 'number', endsAt: 'past' })
	})

	it('drops a frequency the new kind does not have', () => {
		const draft = { ...emptyDraft('price'), trigger: 'perBar' as const }
		expect(withKind(draft, 'signal').trigger).toBe('always')
		expect(withKind({ ...draft, trigger: 'once' }, 'signal').trigger).toBe('once')
	})

	it('keeps everything through an edit', () => {
		const alert = {
			name: 'Watch',
			condition: {
				kind: 'move',
				percent: 2,
				minutes: 30,
				direction: 'up',
				price: 'mid',
			},
			instrumentId: 'a',
			resolution: null,
			trigger: 'always',
			message: 'Go',
			urgent: true,
			cooldownSeconds: 600,
			expiresAt: null,
		} as const
		expect(alertOf(draftOf(alert), 'Other')).toEqual(alert)
	})

	it('keeps the list a market alert follows', () => {
		const condition = {
			kind: 'scan',
			viewId: 'rising',
			viewName: 'Rising',
			change: 'joins',
		} as const
		const alert = alertOf(draftOf({ name: '', condition }), 'A market joins it')
		expect(alert).toMatchObject({ condition, instrumentId: null, trigger: 'always' })
	})

	it('names the alert by itself when nothing was typed', () => {
		const draft = { ...emptyDraft('silence') }
		expect(alertOf(draft, 'Prices stopped')?.name).toBe('Prices stopped')
	})
})
