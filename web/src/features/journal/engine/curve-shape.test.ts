import { describe, expect, it } from 'vitest'

import { curveShape, nearestSpot } from './curve-shape'

describe('curve shape', () => {
	it('places points by time and keeps the starting value in view', () => {
		const shape = curveShape([0, 10, 40], [120, 110, 150], 100)
		expect(shape?.base).toBe(100)
		expect(shape?.spots.map(({ x }) => x)).toEqual([0, 25, 100])
		expect(shape?.spots[2]?.y).toBe(0)
	})

	it('needs two points', () => {
		expect(curveShape([1], [1], 0)).toBeUndefined()
	})

	it('finds the closest point', () => {
		const shape = curveShape([0, 10, 40], [1, 2, 3], 0)
		expect(nearestSpot(shape?.spots ?? [], 30)).toBe(1)
		expect(nearestSpot(shape?.spots ?? [], 90)).toBe(2)
	})
})
