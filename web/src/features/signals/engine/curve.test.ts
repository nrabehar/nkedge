import { describe, expect, it } from 'vitest'

import { curveShape, nearestSpot } from './curve'

const points = [
	{ time: 0, percent: 2 },
	{ time: 50, percent: -2 },
	{ time: 100, percent: 1 },
]

describe('curveShape', () => {
	it('always keeps zero in view', () => {
		const shape = curveShape(points.map((point) => ({ ...point, percent: 5 })))
		expect(shape?.low).toBe(0)
		expect(shape?.zero).toBeCloseTo(96)
	})

	it('finds the result closest to the pointer', () => {
		const shape = curveShape(points)
		expect(shape && nearestSpot(shape, 60).point.time).toBe(50)
	})

	it('needs two results to draw a line', () => {
		expect(curveShape(points.slice(0, 1))).toBeUndefined()
	})
})
