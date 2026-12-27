import { describe, expect, it } from 'vitest'

import type { BiasSettings } from '../api/fundamentals-api'
import { draftOf, settingsBody } from './settings-draft'

const saved: BiasSettings = {
	weights: { surprise: 1, rates: 1, expectations: 0.5, risk: 0.5, positioning: 0.5, tone: 0.5 },
	validation: {
		enforce: true,
		gateHorizonMinutes: 240,
		horizonsMinutes: [60, 240],
		minIc: 0.02,
		minTStat: 2,
	},
	blackout: { minImportance: 3, beforeMinutes: 5, afterMinutes: 10 },
	tone: { useAi: false, preferAi: true },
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
		expect(body?.tone).toEqual({ useAi: true, preferAi: true })
	})

	it('refuses to build a body from a blank or invalid number', () => {
		const draft = draftOf(saved)
		expect(settingsBody(saved, { ...draft, afterMinutes: '' })).toBeUndefined()
		expect(
			settingsBody(saved, { ...draft, weights: { ...draft.weights, rates: 'abc' } }),
		).toBeUndefined()
	})
})
