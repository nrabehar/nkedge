import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { brickSize } from './brick-size'
import { lineBreak, renko, reshape } from './synthetic-bars'

const bar = (time: number, close: number, spread = 1): Bar => ({
	time,
	open: close,
	high: close + spread,
	low: close - spread,
	close,
	volume: 10,
})

const series = (closes: number[]): Bar[] => closes.map((close, index) => bar(index * 60, close, 0))

describe('brickSize', () => {
	it('averages the true range of the last bars', () => {
		expect(brickSize([bar(0, 10), bar(60, 10), bar(120, 10)])).toBe(2)
	})
	it('falls back to a fraction of the price on flat data', () => {
		expect(brickSize(series([100, 100, 100]))).toBeCloseTo(0.1)
	})
})

describe('renko', () => {
	it('builds one brick per full box moved', () => {
		const result = renko(series([100, 102, 104.5, 99]), 60, 2)
		expect(result.map((item) => [item.open, item.close])).toEqual([
			[100, 102],
			[102, 104],
			[102, 100],
		])
	})
	it('needs a two box move to reverse', () => {
		const result = renko(series([100, 102, 101, 99.5]), 60, 2)
		expect(result).toHaveLength(1)
		const reversed = renko(series([100, 102, 97.5]), 60, 2)
		expect(reversed.map((item) => item.close)).toEqual([102, 98])
	})
	it('keeps times strictly increasing within a bar', () => {
		const result = renko(series([100, 108]), 60, 2)
		const times = result.map((item) => item.time)
		expect(times).toEqual(times.toSorted((a, b) => a - b))
		expect(new Set(times).size).toBe(times.length)
		expect(Math.max(...times)).toBeLessThan(120)
	})
	it('puts the bar volume on the first brick only', () => {
		const result = renko(series([100, 106]), 60, 2)
		expect(result.map((item) => item.volume)).toEqual([10, 0, 0])
	})
	it('returns nothing without data', () => {
		expect(renko([], 60)).toEqual([])
	})
})

describe('lineBreak', () => {
	it('adds a line when the close extends the trend', () => {
		const result = lineBreak(series([10, 11, 12, 11.5, 13]))
		expect(result.map((item) => item.close)).toEqual([11, 12, 13])
	})
	it('reverses only when the close breaks the last three lines', () => {
		const result = lineBreak(series([10, 11, 12, 13, 12.5, 9]))
		expect(result.at(-1)).toMatchObject({ open: 12, close: 9 })
		expect(result).toHaveLength(4)
	})
	it('returns nothing without data', () => {
		expect(lineBreak([])).toEqual([])
	})
})

describe('reshape', () => {
	it('passes standard chart types through', () => {
		const bars = series([1, 2])
		expect(reshape(bars, 'candles', 60)).toBe(bars)
	})
})
