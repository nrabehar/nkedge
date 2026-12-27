import { describe, expect, it } from 'vitest'

import type { BiasSettings } from '../api/fundamentals-api'
import { TUNING_FIELDS, tuningBody, tuningDraftOf } from './tuning'

const settings = {
	tone: { useAi: true, hawkish: ['hike'], lookbackDays: 60, halfLifeDays: 14 },
	validation: { enforce: true, folds: 5, horizonsMinutes: [60] },
} as unknown as BiasSettings

describe('fine tuning', () => {
	it('lists each value once', () => {
		expect(new Set(TUNING_FIELDS.map((field) => field.key)).size).toBe(TUNING_FIELDS.length)
	})

	it('reads nested values and keeps everything it does not show', () => {
		expect(tuningDraftOf(settings)['tone.halfLifeDays']).toBe('14')
		const body = tuningBody(settings, { 'tone.lookbackDays': 30, 'validation.folds': 6 })
		expect(body.tone).toMatchObject({ useAi: true, hawkish: ['hike'], lookbackDays: 30 })
		expect(body.validation).toMatchObject({ enforce: true, horizonsMinutes: [60], folds: 6 })
	})
})
