import { describe, expect, it } from 'vitest'

import {
	barsPerMs,
	formatBars,
	formatBytes,
	formatSpan,
	allocateBars,
	limitPresets,
	parseSize,
	previewBudget,
	sizeInput,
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

const span = (id: string, storedBars: number, retainedFrom?: Date) => ({
	id,
	storedBars,
	storedFrom: new Date(0),
	storedTo: new Date((storedBars - 1) * DAY),
	retainedFrom,
})

describe('previewBudget', () => {
	it('measures how densely the bars are stored', () => {
		expect(barsPerMs(span('m1', 1001))).toBe(1 / DAY)
		expect(barsPerMs({ storedBars: 1 })).toBeUndefined()
	})

	it('trims the largest series of a pair and keeps the small ones whole', () => {
		const preview = previewBudget([span('m1', 2000), span('d1', 100)], 200_000, 200)
		expect(preview.series).toEqual([
			{ id: 'm1', keptBars: 900, removedBars: 1100, keptFrom: new Date(1100 * DAY) },
			{ id: 'd1', keptBars: 100, removedBars: 0, keptFrom: new Date(0) },
		])
		expect(preview.removedBars).toBe(1100)
		expect(preview.freedBytes).toBe(220_000)
	})

	it('removes nothing without a limit or while the pair fits', () => {
		expect(previewBudget([span('m1', 2000)], null, 200).removedBars).toBe(0)
		expect(previewBudget([span('m1', 2000)], 1_000_000, 200).removedBars).toBe(0)
	})
})

describe('allocateBars', () => {
	it('gives spare room back to series that were trimmed before', () => {
		expect(
			allocateBars(1000, [
				{ id: 'm1', storedBars: 400, trimmed: true },
				{ id: 'h1', storedBars: 100, trimmed: false },
			]),
		).toEqual(
			new Map([
				['m1', 900],
				['h1', null],
			]),
		)
	})
})

describe('sizes', () => {
	it('reads a size typed in megabytes or gigabytes', () => {
		expect(parseSize('500', 'MB')).toBe(500_000_000)
		expect(parseSize('1,5', 'GB')).toBe(1_500_000_000)
		expect(parseSize('', 'MB')).toBeUndefined()
		expect(parseSize('abc', 'GB')).toBeUndefined()
	})

	it('writes a size back in the largest whole unit', () => {
		expect(sizeInput(2_500_000_000)).toEqual({ value: '2.5', unit: 'GB' })
		expect(sizeInput(250_000_000)).toEqual({ value: '250', unit: 'MB' })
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
