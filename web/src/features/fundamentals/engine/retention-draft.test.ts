import { describe, expect, it } from 'vitest'

import type { MacroSettings } from '../api/fundamentals-api'
import {
	BODY_RULE,
	cutoffDate,
	RETENTION_RULES,
	retentionBody,
	retentionChanges,
	retentionDraftOf,
	retentionInvalid,
} from './retention-draft'

const saved: MacroSettings = {
	eventsRetentionDays: null,
	observationsRetentionDays: 730,
	documentsRetentionDays: null,
	lookbackDays: 3,
	lookaheadDays: 14,
	burstImportance: 3,
	burstBeforeSeconds: 30,
	burstAfterSeconds: 900,
	burstEverySeconds: 5,
	seriesOverlapDays: 10,
	maxBackoffMinutes: 60,
	backfillChunksPerRun: 3,
	backfillPauseSeconds: 5,
	documentBodyDays: 180,
	aiCallsRetentionDays: 90,
}

const draft = retentionDraftOf(saved)

describe('retention draft', () => {
	it('maps forever to an empty value and back', () => {
		expect(draft.eventsRetentionDays).toBe('')
		expect(retentionBody(draft, { ...draft, observationsRetentionDays: '' })).toEqual({
			observationsRetentionDays: null,
		})
	})

	it('sends only the edited fields', () => {
		expect(retentionBody(draft, draft)).toEqual({})
		const edited = { ...draft, eventsRetentionDays: '500', aiCallsRetentionDays: '30' }
		expect(retentionBody(draft, edited)).toEqual({
			eventsRetentionDays: 500,
			aiCallsRetentionDays: 30,
		})
		expect(retentionChanges(draft, edited)).toBe(2)
	})

	it('refuses values under the minimum or a blank required field', () => {
		const rule = RETENTION_RULES.events
		if (!rule) throw new Error('missing rule')
		expect(retentionInvalid({ ...draft, eventsRetentionDays: '30' }, rule)).toBe(true)
		expect(retentionInvalid({ ...draft, documentBodyDays: '' }, BODY_RULE)).toBe(true)
		expect(retentionBody(draft, { ...draft, documentBodyDays: '3' })).toBeUndefined()
	})

	it('computes the cutoff date of a limit', () => {
		expect(cutoffDate('', 0)).toBeNull()
		expect(cutoffDate('1', 86_400_000)?.getTime()).toBe(0)
	})
})
