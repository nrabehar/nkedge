import { describe, expect, it } from 'vitest'

import type { DrawModel } from '../engine/render-model'
import { futureBars, rightSpace } from './future-reach'

const draw = (shape: DrawModel['shape'], times: number[]): DrawModel =>
	({
		kind: 'draw',
		id: 0,
		title: '',
		shape,
		items: times.map((time) => ({
			time1: time,
			price1: 1,
			time2: time,
			price2: 1,
			color: '',
			fill: '',
			text: '',
		})),
	}) as unknown as DrawModel

describe('futureBars', () => {
	it('counts how many bars past the last one the drawings reach', () => {
		expect(futureBars([draw('path', [100, 160, 220])], 100, 60)).toBe(2)
		expect(futureBars([draw('path', [100, 130])], 100, 60)).toBe(1)
	})

	it('ignores past drawings, table cells and an empty chart', () => {
		expect(futureBars([draw('line', [40, 100])], 100, 60)).toBe(0)
		expect(futureBars([draw('cell', [9000])], 100, 60)).toBe(0)
		expect(futureBars([draw('path', [500])], undefined, 60)).toBe(0)
	})
})

describe('rightSpace', () => {
	it('keeps the chosen margin unless drawings reach further', () => {
		expect(rightSpace(10, 0)).toBe(10)
		expect(rightSpace(10, 5)).toBe(10)
		expect(rightSpace(10, 20)).toBe(22)
	})
})
