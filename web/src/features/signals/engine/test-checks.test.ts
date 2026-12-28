import { describe, expect, it } from 'vitest'

import type { SignalSettings } from '../api/signals-api'
import { testChecks } from './test-checks'
import { makeQualification } from './test-fixtures'

const rules = {
	minTrades: 30,
	minProfitFactor: 1.3,
	minProfitableFoldShare: 0.75,
	maxDrawdownPercent: 20,
} as SignalSettings

const failed = (patch: Parameters<typeof makeQualification>[0]) =>
	testChecks(makeQualification(patch), rules)
		.filter((check) => !check.passed)
		.map((check) => check.key)

describe('testChecks', () => {
	it('fails only the luck check for a market on trial', () => {
		expect(failed({})).toEqual(['luck'])
	})

	it('follows the decision the engine took', () => {
		expect(failed({ reasons: ['too_few_trades', 'deep_drawdown'], certainty: 4 })).toEqual([
			'trades',
			'drop',
		])
	})
})
