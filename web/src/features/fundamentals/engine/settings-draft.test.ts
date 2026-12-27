import { describe, expect, it } from 'vitest'

import type { BiasSettings } from '../api/fundamentals-api'
import { changedCount, draftOf, invalidFields, settingsBody } from './settings-draft'

const saved: BiasSettings = {
	weights: {
		surprise: 1,
		rates: 1,
		expectations: 0.5,
		risk: 0.5,
		geo: 0.5,
		positioning: 0.5,
		funding: 0.5,
		anticipation: 0.5,
		tone: 0.5,
	},
	validation: {
		enforce: true,
		gateHorizonMinutes: 240,
		horizonsMinutes: [60, 240],
		minIc: 0.02,
		minTStat: 2,
		folds: 5,
		minPositiveFolds: 4,
	},
	blackout: { minImportance: 3, beforeMinutes: 5, afterMinutes: 10 },
	tone: {
		useAi: false,
		preferAi: true,
		instructions: 'Judge the tone.',
		hawkish: ['rate hike'],
		dovish: ['rate cut'],
	},
}

describe('settings draft', () => {
	it('round-trips saved settings without changes', () => {
		expect(settingsBody(saved, draftOf(saved))).toEqual(saved)
	})

	it('keeps untouched nested fields while applying edits', () => {
		const draft = { ...draftOf(saved), enforce: false, beforeMinutes: '15', useAi: true }
		const body = settingsBody(saved, draft)
		expect(body?.validation).toEqual({ ...saved.validation, enforce: false })
		expect(body?.blackout.beforeMinutes).toBe(15)
		expect(body?.tone).toEqual({ ...saved.tone, useAi: true })
	})

	it('refuses to build a body from a blank or invalid number', () => {
		const draft = draftOf(saved)
		expect(settingsBody(saved, { ...draft, afterMinutes: '' })).toBeUndefined()
		expect(
			settingsBody(saved, { ...draft, weights: { ...draft.weights, rates: 'abc' } }),
		).toBeUndefined()
	})

	it('rejects values outside the range the server accepts', () => {
		const draft = draftOf(saved)
		expect(settingsBody(saved, { ...draft, beforeMinutes: '2.5' })).toBeUndefined()
		expect(
			invalidFields({
				...draft,
				afterMinutes: '500',
				weights: { ...draft.weights, risk: '-1' },
			}),
		).toEqual(['risk', 'afterMinutes'])
		expect(invalidFields(draft)).toEqual([])
	})

	it('counts each edited field once', () => {
		const draft = draftOf(saved)
		expect(changedCount(draft, draft)).toBe(0)
		expect(
			changedCount(draft, {
				...draft,
				enforce: false,
				weights: { ...draft.weights, tone: '1' },
			}),
		).toBe(2)
	})
})
