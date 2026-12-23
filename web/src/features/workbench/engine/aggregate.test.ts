import { beforeEach, describe, expect, it } from 'vitest'

import { aggregateBars, isDerived } from './aggregate'
import type { Bar } from './bar'
import { setNativeResolutions } from './resolutions'

beforeEach(() => setNativeResolutions(['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1']))

const bar = (time: number, open: number, high: number, low: number, close: number): Bar => ({
	time,
	open,
	high,
	low,
	close,
	volume: 1,
})

describe('aggregateBars', () => {
	it('merges hourly bars into aligned two hour buckets', () => {
		const base = 1_700_000_000 - (1_700_000_000 % 7200)
		const result = aggregateBars(
			[bar(base, 1, 5, 0, 2), bar(base + 3600, 2, 7, 1, 6), bar(base + 7200, 6, 8, 5, 7)],
			'H2',
		)
		expect(result).toEqual([
			{ time: base, open: 1, high: 7, low: 0, close: 6, volume: 2 },
			{ time: base + 7200, open: 6, high: 8, low: 5, close: 7, volume: 1 },
		])
	})
	it('aligns monthly buckets on the first of the month in UTC', () => {
		const jan = Date.UTC(2026, 0, 1) / 1000
		const result = aggregateBars(
			[bar(jan + 86_400 * 3, 1, 2, 1, 2), bar(jan + 86_400 * 33, 2, 4, 2, 3)],
			'MN1',
		)
		expect(result.map((item) => item.time)).toEqual([jan, Date.UTC(2026, 1, 1) / 1000])
	})
	it('groups three months into a quarter', () => {
		const result = aggregateBars(
			[
				bar(Date.UTC(2026, 1, 10) / 1000, 1, 1, 1, 1),
				bar(Date.UTC(2026, 2, 10) / 1000, 2, 2, 2, 2),
			],
			'MN3',
		)
		expect(result).toHaveLength(1)
		expect(result[0]?.time).toBe(Date.UTC(2026, 0, 1) / 1000)
	})
	it('flags derived resolutions only', () => {
		expect(isDerived('H2')).toBe(true)
		expect(isDerived('H1')).toBe(false)
	})
})
