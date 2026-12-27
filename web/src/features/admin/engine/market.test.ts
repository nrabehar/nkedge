import { describe, expect, it } from 'vitest'

import type { AdminTarget } from '../api/admin-api'
import { chartTarget, nearestIndex, preferredResolution, silenceOf, summaryOf } from './market'

const target = (patch: Partial<AdminTarget>): AdminTarget => ({
	id: patch.resolution ?? 'x',
	instrumentId: 'i',
	symbol: 'BTCUSD',
	source: 'Capital.com',
	resolution: 'H1',
	live: false,
	since: new Date(0),
	enabled: true,
	state: 'ok',
	storedBars: 100,
	storedBytes: 1,
	...patch,
})

const at = (hours: number) => new Date(hours * 3_600_000)

describe('chartTarget', () => {
	it('prefers the hourly series but never one without prices', () => {
		const m15 = target({ resolution: 'M15' })
		expect(chartTarget([m15, target({ resolution: 'H1' })])?.resolution).toBe('H1')
		expect(chartTarget([m15, target({ resolution: 'H1', storedBars: 0 })])).toBe(m15)
		expect(chartTarget([target({ storedBars: 0 })])).toBeUndefined()
	})
})

describe('summaryOf', () => {
	it('reports the worst delay first', () => {
		expect(
			summaryOf([
				target({ state: 'lagging', lagSeconds: 7200 }),
				target({ state: 'lagging', lagSeconds: 3600 }),
				target({ state: 'backfilling' }),
			]),
		).toEqual({ kind: 'behind', count: 2, lag: '2.0 h' })
	})

	it('tells first prices, loading, current and paused apart', () => {
		expect(summaryOf([target({ state: 'pending', storedBars: 0 })]).kind).toBe('waiting')
		expect(summaryOf([target({}), target({ state: 'backfilling' })]).kind).toBe('loading')
		expect(summaryOf([target({})]).kind).toBe('current')
		expect(summaryOf([target({ enabled: false })]).kind).toBe('off')
	})
})

describe('nearestIndex', () => {
	it('stays inside the series', () => {
		expect(nearestIndex(-1, 10)).toBe(0)
		expect(nearestIndex(0.5, 11)).toBe(5)
		expect(nearestIndex(3, 10)).toBe(9)
	})
})

describe('silenceOf', () => {
	const now = 10 * 3_600_000

	it('spots a collector that stopped, and stays quiet when one series still moves', () => {
		const late = target({ state: 'lagging', coveredTo: at(4) })
		expect(silenceOf([late, target({ coveredTo: at(7) })], now)).toBe(3 * 3600)
		expect(silenceOf([late, target({ coveredTo: at(9.9) })], now)).toBeUndefined()
	})

	it('does not alarm on a closed market', () => {
		expect(silenceOf([target({ state: 'ok', coveredTo: at(1) })], now)).toBeUndefined()
	})
})

describe('preferredResolution', () => {
	it('picks the length that shows about a week, or whatever exists', () => {
		expect(preferredResolution(['M1', 'H1', 'D1'])).toBe('H1')
		expect(preferredResolution(['W1'])).toBe('W1')
		expect(preferredResolution([])).toBeUndefined()
	})
})
