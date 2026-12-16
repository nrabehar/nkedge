import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { kagi, pointFigure, rangeBars } from './synthetic-reversals'

const flat = (closes: number[]): Bar[] =>
	closes.map((close, index) => ({
		time: index * 60,
		open: close,
		high: close,
		low: close,
		close,
		volume: 1,
	}))

const increasing = (bars: readonly Bar[]) =>
	bars.every((item, i) => i === 0 || item.time > bars[i - 1]!.time)

describe('range bars', () => {
	it('closes a bar each time the range reaches the size', () => {
		const result = rangeBars(flat([100, 102, 104, 106, 103, 100]), 2)
		expect(result.length).toBeGreaterThanOrEqual(4)
		for (const item of result) expect(item.high - item.low).toBeLessThanOrEqual(2 + 1e-9)
		expect(increasing(result)).toBe(true)
	})
	it('returns nothing without data', () => {
		expect(rangeBars([], 1)).toEqual([])
	})
})

describe('kagi', () => {
	it('extends the line then reverses on a large enough move', () => {
		const result = kagi(flat([100, 101, 103, 102, 98, 99, 104]), 3)
		expect(result.map((item) => [item.open, item.close])).toEqual([
			[100, 103],
			[103, 98],
			[98, 104],
		])
	})
})

describe('point and figure', () => {
	it('starts a new column after a three box reversal', () => {
		const result = pointFigure(flat([100, 101, 102, 103, 100, 97, 104]), 1)
		expect(result.length).toBe(3)
		expect(result[0]?.close).toBeGreaterThan(result[0]?.open ?? 0)
		expect(result[1]?.close).toBeLessThan(result[1]?.open ?? 0)
		expect(increasing(result)).toBe(true)
	})
})
