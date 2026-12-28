import { describe, expect, it } from 'vitest'

import type { Track } from '../api/signals-api'
import { describeReason, describeTrackReason, reasonCodes } from './reasons'
import { makeQualification, makeTrack } from './test-fixtures'

const track = (reason: string | null, reasons: string[] = []): Track =>
	makeTrack({
		reason,
		qualification: reasons.length === 0 ? null : makeQualification({ reasons }),
	})

describe('reasons', () => {
	it('splits combined codes', () => {
		expect(reasonCodes('too_few_trades, low_profit_factor')).toEqual([
			'too_few_trades',
			'low_profit_factor',
		])
		expect(reasonCodes(null)).toEqual([])
	})

	it('falls back to the raw code', () => {
		expect(describeReason('data_gap')).toBe('Some prices are missing')
		expect(describeReason('brand_new_code')).toBe('brand_new_code')
	})

	it('reads the qualification reasons when the track has none', () => {
		expect(describeTrackReason(track('too_few_trades,low_profit_factor'))).toBe(
			'Too few trades, Gains too small compared with losses',
		)
		expect(describeTrackReason(track(null, ['deep_drawdown']))).toBe('Fell too deep on the way')
		expect(describeTrackReason(track(null))).toBe('')
	})

	it('says how far a trial is from being proven', () => {
		const trial = makeTrack({
			status: 'trial',
			reason: 'may_be_luck',
			qualification: makeQualification(),
		})
		expect(describeTrackReason(trial)).toBe(
			'Good so far, but could be luck: certainty 1.5 of 3.5 needed',
		)
	})
})
