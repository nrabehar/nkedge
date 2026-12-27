import { describe, expect, it } from 'vitest'

import { linePath } from './line-path'

describe('linePath', () => {
	it('scales values into the box with the highest at the top', () => {
		expect(linePath([1, 3, 2], 100, 10)).toEqual({
			path: 'M0 10 L50 0 L100 5',
			min: 1,
			max: 3,
			last: { x: 100, y: 5 },
		})
	})

	it('draws nothing without values and a flat line for a constant', () => {
		expect(linePath([], 100, 10).path).toBe('')
		expect(linePath([2, 2], 100, 10).path).toBe('M0 10 L100 10')
	})
})
