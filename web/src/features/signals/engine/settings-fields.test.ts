import { describe, expect, it } from 'vitest'

import type { SignalSettings } from '../api/signals-api'
import { SETTING_GROUPS, settingsPatch } from './settings-fields'

const saved: SignalSettings = {
	minHistoryBars: 1000,
	maxQualificationBars: 20_000,
	maxReplayBars: 5000,
	folds: 4,
	minTrades: 30,
	minProfitFactor: 1.3,
	minProfitableFoldShare: 0.75,
	maxDrawdownPercent: 20,
	acceptedLuckyPasses: 0.1,
	requalifyAfterBars: 500,
	liveWindow: 30,
	liveMinTrades: 20,
	suspendBelowProfitFactor: 1,
	resumeAboveProfitFactor: 1.3,
}

describe('settings fields', () => {
	it('lists every setting once', () => {
		const keys = SETTING_GROUPS.flatMap((group) => group.fields.map((field) => field.key))
		expect(keys.toSorted()).toEqual(Object.keys(saved).toSorted())
	})

	it('sends only what changed', () => {
		expect(settingsPatch(saved, { folds: '5', minTrades: '30' })).toEqual({ folds: 5 })
		expect(settingsPatch(saved, {})).toEqual({})
	})

	it('refuses a value that is not a number', () => {
		expect(settingsPatch(saved, { folds: '' })).toBeUndefined()
		expect(settingsPatch(saved, { folds: 'abc' })).toBeUndefined()
	})
})
