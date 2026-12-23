import { describe, expect, it } from 'vitest'

import {
	barsPerMs,
	formatBars,
	formatBytes,
	formatSpan,
	limitPresets,
	previewLimit,
} from './storage'

const DAY = 86_400_000

describe('formatting', () => {
	it('scales bytes to a readable unit', () => {
		expect(formatBytes(512)).toBe('512 B')
		expect(formatBytes(1_536_000)).toBe('1.5 MB')
		expect(formatBytes(222_000_000)).toBe('222 MB')
	})

	it('shortens bar counts', () => {
		expect(formatBars(1_053_589)).toBe('1.1M')
		expect(formatBars(950)).toBe('950')
	})

	it('describes a span in the largest sensible unit', () => {
		expect(formatSpan(3 * 3_600_000)).toBe('3 hours')
		expect(formatSpan(12 * DAY)).toBe('12 days')
		expect(formatSpan(91 * DAY)).toBe('3 months')
		expect(formatSpan(730 * DAY)).toBe('2.0 years')
	})
})

describe('previewLimit', () => {
	const series = {
		storedBars: 1001,
		storedFrom: new Date(0),
		storedTo: new Date(1000 * DAY),
	}

	it('measures how densely the bars are stored', () => {
		expect(barsPerMs(series)).toBe(1 / DAY)
		expect(barsPerMs({ storedBars: 1 })).toBeUndefined()
	})

	it('keeps the newest bars and reports what goes away', () => {
		expect(previewLimit(series, 101, 200)).toEqual({
			keptBars: 101,
			removedBars: 900,
			freedBytes: 180_000,
			keptFrom: new Date(900 * DAY),
		})
	})

	it('changes nothing when the limit is above what is stored', () => {
		expect(previewLimit(series, 5000, 200)).toEqual({
			keptBars: 1001,
			removedBars: 0,
			freedBytes: 0,
			keptFrom: new Date(0),
		})
		expect(previewLimit(series, null, 200).removedBars).toBe(0)
	})
})

describe('limitPresets', () => {
	it('offers round limits between the minimum and what is stored', () => {
		expect(limitPresets(100, 3000)).toEqual([100, 250, 500, 1000, 2500])
	})

	it('spreads at most five presets over a wide range', () => {
		expect(limitPresets(100, 2_000_000)).toEqual([100, 1000, 10_000, 100_000, 1_000_000])
	})
})
