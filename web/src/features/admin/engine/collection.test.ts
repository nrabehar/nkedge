import { describe, expect, it } from 'vitest'

import type { AdminTarget } from '../api/admin-api'
import {
	columnOrder,
	countStates,
	filterTargets,
	formatAge,
	formatLag,
	groupTargets,
	healthOf,
	missingSeries,
	resolutionOrder,
	worstState,
} from './collection'

const target = (
	symbol: string,
	resolution: string,
	state: AdminTarget['state'],
	source = 'Demo',
): AdminTarget => ({
	id: `${symbol}-${resolution}-${source}`,
	instrumentId: `${source}-${symbol}`,
	symbol,
	source,
	resolution,
	live: false,
	since: new Date(0),
	storedBars: 0,
	storedBytes: 0,
	enabled: state !== 'disabled',
	state,
	coveredFrom: null,
	coveredTo: null,
	lagSeconds: null,
})

const order = resolutionOrder(() => ['M1', 'M5', 'H1', 'D1'])

describe('worstState', () => {
	it('keeps the state that needs the most attention', () => {
		expect(worstState(['ok', 'backfilling', 'lagging'])).toBe('lagging')
		expect(worstState(['ok', 'disabled'])).toBe('ok')
		expect(worstState([])).toBe('disabled')
	})
})

describe('groupTargets', () => {
	it('gathers the series of one instrument in the provider resolution order', () => {
		const groups = groupTargets(
			[target('GOLD', 'D1', 'ok'), target('GOLD', 'M1', 'ok'), target('GOLD', 'H1', 'ok')],
			order,
		)
		expect(groups).toHaveLength(1)
		expect(groups[0]?.targets.map((item) => item.resolution)).toEqual(['M1', 'H1', 'D1'])
	})

	it('lists the instruments that need attention first, then by symbol', () => {
		const groups = groupTargets(
			[
				target('BTC', 'M1', 'ok'),
				target('SILVER', 'M1', 'ok'),
				target('SILVER', 'M5', 'lagging'),
				target('AUD', 'M1', 'ok'),
			],
			order,
		)
		expect(groups.map((group) => [group.symbol, group.state])).toEqual([
			['SILVER', 'lagging'],
			['AUD', 'ok'],
			['BTC', 'ok'],
		])
	})

	it('keeps the same symbol from two sources apart', () => {
		const groups = groupTargets(
			[target('GOLD', 'M1', 'ok', 'A'), target('GOLD', 'M1', 'ok', 'B')],
			order,
		)
		expect(groups.map((group) => group.source)).toEqual(['A', 'B'])
	})

	it('puts resolutions the provider does not declare last', () => {
		const groups = groupTargets([target('GOLD', 'S5', 'ok'), target('GOLD', 'M1', 'ok')], order)
		expect(groups[0]?.targets.map((item) => item.resolution)).toEqual(['M1', 'S5'])
	})
})

describe('filterTargets and countStates', () => {
	const all = [
		target('GOLD', 'M1', 'ok'),
		target('GOLD', 'M5', 'lagging'),
		target('BTCUSD', 'M1', 'ok', 'Crypto'),
	]

	it('filters by state and by symbol or source text', () => {
		expect(filterTargets(all, 'ok', '')).toHaveLength(2)
		expect(filterTargets(all, undefined, 'gold')).toHaveLength(2)
		expect(filterTargets(all, undefined, 'crypto')).toHaveLength(1)
		expect(filterTargets(all, 'lagging', 'btc')).toHaveLength(0)
	})

	it('counts the series in each state', () => {
		const count = countStates(all)
		expect(count('ok')).toBe(2)
		expect(count('lagging')).toBe(1)
		expect(count('pending')).toBe(0)
	})
})

describe('formatLag', () => {
	it('picks the unit that keeps the number short', () => {
		expect(formatLag(null)).toBe('—')
		expect(formatLag(20)).toBe('now')
		expect(formatLag(120)).toBe('2 min')
		expect(formatLag(5400)).toBe('1.5 h')
		expect(formatLag(172_800)).toBe('2.0 d')
	})
})

describe('healthOf', () => {
	it('sums the series needing attention and the largest lag of running series', () => {
		const lagging = { ...target('GOLD', 'M1', 'lagging'), lagSeconds: 900 }
		const paused = { ...target('GOLD', 'M5', 'disabled'), lagSeconds: 99_999 }
		const fine = { ...target('BTC', 'M1', 'ok'), lagSeconds: 60 }
		expect(healthOf([lagging, paused, fine])).toEqual({
			total: 3,
			attention: 1,
			worst: 'lagging',
			maxLag: 900,
		})
		expect(healthOf([]).maxLag).toBeUndefined()
	})
})

describe('formatAge', () => {
	const now = Date.UTC(2026, 11, 23, 12)

	it('names the age in the largest whole unit', () => {
		expect(formatAge(new Date(now - 7 * 86_400_000), now)).toBe('7 days ago')
		expect(formatAge(new Date(now - 3 * 3_600_000), now)).toBe('3 hours ago')
		expect(formatAge(new Date(now - 86_400_000), now)).toBe('yesterday')
		expect(formatAge(new Date(now - 5000), now)).toBe('now')
	})
})

describe('columnOrder', () => {
	it('puts tick series first and unknown steps last', () => {
		expect(
			[60, null, undefined, 1].toSorted((a, b) => columnOrder(a) - columnOrder(b)),
		).toEqual([null, 1, 60, undefined])
	})
})

describe('missingSeries', () => {
	it('lists the instruments and resolutions a source could still collect', () => {
		expect(
			missingSeries(
				['a', 'b'],
				['T1', 'S1', 'M1'],
				[
					{ instrumentId: 'a', resolution: 'M1' },
					{ instrumentId: 'b', resolution: 'M1' },
					{ instrumentId: 'b', resolution: 'T1' },
				],
			),
		).toEqual({ instrumentIds: ['a', 'b'], resolutions: ['T1', 'S1'] })
		expect(missingSeries(['a'], ['M1'], [{ instrumentId: 'a', resolution: 'M1' }])).toEqual({
			instrumentIds: [],
			resolutions: [],
		})
	})
})
