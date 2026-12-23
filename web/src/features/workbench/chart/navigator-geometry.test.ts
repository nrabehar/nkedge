import { describe, expect, it } from 'vitest'

import {
	areaPath,
	brushOf,
	linePath,
	movedBrush,
	rangeOf,
	sampleCloses,
} from './navigator-geometry'

describe('sampleCloses', () => {
	it('keeps short series and thins long ones while keeping both ends', () => {
		expect(sampleCloses([1, 2, 3], 10)).toEqual([1, 2, 3])
		const long = Array.from({ length: 1001 }, (_, index) => index)
		const sampled = sampleCloses(long, 11)
		expect(sampled).toHaveLength(11)
		expect(sampled[0]).toBe(0)
		expect(sampled.at(-1)).toBe(1000)
		expect(sampled[5]).toBe(500)
	})
})

describe('areaPath', () => {
	it('maps the lowest value to the bottom and the highest to the top', () => {
		expect(areaPath([10, 20], 100, 50)).toBe('M0,50 L0.0,50.0 L100.0,0.0 L100,50 Z')
		expect(areaPath([5], 100, 50)).toBe('')
		expect(linePath([10, 20], 100, 50)).toBe('M0.0,50.0 L100.0,0.0')
		expect(linePath([10, 20], 0, 50)).toBe('')
	})
})

describe('brush and range', () => {
	it('converts a visible range to a brush and back', () => {
		const brush = brushOf({ from: 25, to: 75 }, 101, 400)
		expect(brush).toEqual({ left: 100, right: 300 })
		expect(rangeOf(brush, 101, 400)).toEqual({ from: 25, to: 75 })
	})

	it('clamps the brush to the track', () => {
		expect(brushOf({ from: -10, to: 120 }, 101, 400)).toEqual({ left: 0, right: 400 })
	})

	it('moves the brush without changing its size and keeps half of it on the track', () => {
		expect(movedBrush({ left: 100, right: 200 }, 50, 400)).toEqual({ left: 150, right: 250 })
		expect(movedBrush({ left: 100, right: 200 }, 1000, 400)).toEqual({ left: 350, right: 450 })
		expect(movedBrush({ left: 100, right: 200 }, -1000, 400)).toEqual({ left: -50, right: 50 })
	})
})
