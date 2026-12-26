import { describe, expect, it } from 'vitest'

import type { Track } from '../api/signals-api'
import { describeReason, describeTrackReason, reasonCodes } from './reasons'
import { makeTrack } from './test-fixtures'

const qualification = (reasons: string[]): Track['qualification'] => ({
	from: 0,
	to: 1,
	bars: 1000,
	trades: 3,
	profitFactor: 0.8,
	netPercent: -1,
	maxDrawdownPercent: 4,
	foldPercents: [],
	profitableFoldShare: 0,
	reasons,
})

const track = (reason: string | null, reasons: string[] = []): Track =>
	makeTrack({ reason, qualification: reasons.length === 0 ? null : qualification(reasons) })

describe('reasons', () => {
	it('splits combined codes', () => {
		expect(reasonCodes('too_few_trades, low_profit_factor')).toEqual([
			'too_few_trades',
			'low_profit_factor',
		])
		expect(reasonCodes(null)).toEqual([])
	})

	it('falls back to the raw code', () => {
		expect(describeReason('data_gap')).toBe('Gap in the price data')
		expect(describeReason('brand_new_code')).toBe('brand_new_code')
	})

	it('reads the qualification reasons when the track has none', () => {
		expect(describeTrackReason(track('too_few_trades,low_profit_factor'))).toBe(
			'Too few trades, Profit factor too low',
		)
		expect(describeTrackReason(track(null, ['deep_drawdown']))).toBe('Drawdown too deep')
		expect(describeTrackReason(track(null))).toBe('')
	})
})
