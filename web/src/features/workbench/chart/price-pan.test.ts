import { PriceScaleMode } from 'lightweight-charts'
import { describe, expect, it } from 'vitest'

import { shiftedRange } from './price-pan'

describe('shiftedRange', () => {
	it('moves a linear range by the dragged distance', () => {
		expect(shiftedRange({ from: 100, to: 200 }, 50, 500, PriceScaleMode.Normal, false)).toEqual(
			{
				from: 110,
				to: 210,
			},
		)
	})

	it('moves the other way on an inverted scale', () => {
		expect(shiftedRange({ from: 100, to: 200 }, 50, 500, PriceScaleMode.Normal, true)).toEqual({
			from: 90,
			to: 190,
		})
	})

	it('moves a logarithmic range by a constant ratio', () => {
		const next = shiftedRange(
			{ from: 100, to: 400 },
			100,
			200,
			PriceScaleMode.Logarithmic,
			false,
		)
		expect(next?.from).toBeCloseTo(200)
		expect(next?.to).toBeCloseTo(800)
	})

	it('leaves percentage scales alone', () => {
		expect(
			shiftedRange({ from: 0, to: 10 }, 20, 100, PriceScaleMode.Percentage, false),
		).toBeUndefined()
	})
})
