import { describe, expect, it } from 'vitest'

import { moveAnchorsTo, shiftAnchors } from './move-anchors'

const axis = { times: [0, 60, 120, 180], step: 60 }
const line = { a: [60_000, 100], b: [120_000, 110] } as const

describe('shiftAnchors', () => {
	it('moves every point by the same candles and price', () => {
		expect(shiftAnchors(line, axis, 1, -5)).toEqual({ a: [120_000, 95], b: [180_000, 105] })
	})
})

describe('moveAnchorsTo', () => {
	it('puts the first point on the target and keeps the shape', () => {
		expect(moveAnchorsTo(line, axis, { time: 120, price: 200 }, false)).toEqual({
			a: [120_000, 200],
			b: [180_000, 210],
		})
	})

	it('keeps proportions on a market with another price level', () => {
		expect(moveAnchorsTo(line, axis, { time: 60, price: 2000 }, true)).toEqual({
			a: [60_000, 2000],
			b: [120_000, 2200],
		})
	})
})
