import { describe, expect, it } from 'vitest'

import type { DrawModel } from '../engine/render-model'

import {
	distanceToSegment,
	hitShape,
	noteRect,
	projectItem,
	projectModel,
	projectModels,
} from './geometry'
import type { Projection, Shape } from './geometry'

const PROJECTION: Projection = {
	viewport: { width: 800, height: 600 },
	x: (time) => (time >= 0 ? time : undefined),
	y: (price) => 1000 - price,
}

const model = (overrides: Partial<DrawModel>): DrawModel => ({
	kind: 'draw',
	id: 1,
	title: 'x',
	shape: 'line',
	border: 'rgba(0, 0, 0, 0)',
	detail: false,
	width: 2,
	style: 'solid',
	extend: 'none',
	arrow: 'none',
	size: 'normal',
	place: 'right',
	corner: 'topRight',
	closed: false,
	items: [
		{
			time1: 100,
			price1: 900,
			time2: 300,
			price2: 800,
			color: 'red',
			fill: 'rgba(0, 0, 0, 0)',
			text: '',
		},
	],
	...overrides,
})

const only = (value: DrawModel): Shape => {
	const [shape] = projectModel(value, PROJECTION)
	if (!shape) throw new Error('no shape')
	return shape
}

describe('projectItem', () => {
	it('projects a line to pixel coordinates', () => {
		expect(only(model({}))).toMatchObject({
			kind: 'line',
			from: { x: 100, y: 100 },
			to: { x: 300, y: 200 },
		})
	})

	it('puts arrow heads on the real end points even when the line is extended', () => {
		const shape = only(model({ arrow: 'both', extend: 'right' }))
		if (shape.kind !== 'line') throw new Error('line expected')
		expect(shape.heads).toHaveLength(2)
		expect(shape.heads[0]?.at).toEqual({ x: 300, y: 200 })
		expect(shape.heads[1]?.at).toEqual({ x: 100, y: 100 })
		expect(only(model({ arrow: 'none' }))).toMatchObject({ heads: [] })
	})

	it('projects an ellipse inside its corners and hits its outline', () => {
		const shape = only(model({ shape: 'ellipse' }))
		expect(shape).toMatchObject({
			kind: 'ellipse',
			left: 100,
			right: 300,
			top: 100,
			bottom: 200,
		})
		expect(hitShape(shape, { x: 100, y: 150 }, 3)).toBe(true)
		expect(hitShape(shape, { x: 200, y: 150 }, 3)).toBe(false)
		expect(hitShape(shape, { x: 105, y: 105 }, 3)).toBe(false)
	})

	it('extends a line along its direction', () => {
		const shape = only(model({ extend: 'right' }))
		if (shape.kind !== 'line') throw new Error('line expected')
		expect(shape.from).toEqual({ x: 100, y: 100 })
		expect(shape.to.x).toBeGreaterThan(50_000)
		expect((shape.to.y - 100) / (shape.to.x - 100)).toBeCloseTo(0.5, 6)
	})

	it('extends to the left of the earlier point whatever the click order', () => {
		const flipped = model({
			extend: 'left',
			items: [
				{
					time1: 300,
					price1: 800,
					time2: 100,
					price2: 900,
					color: 'red',
					fill: '',
					text: '',
				},
			],
		})
		const shape = only(flipped)
		if (shape.kind !== 'line') throw new Error('line expected')
		const xs = [shape.from.x, shape.to.x]
		expect(Math.min(...xs)).toBeLessThan(-50_000)
		expect(Math.max(...xs)).toBe(300)
	})

	it('keeps a vertical line extended in both directions', () => {
		const vertical = model({
			extend: 'both',
			items: [
				{
					time1: 100,
					price1: 900,
					time2: 100,
					price2: 901,
					color: 'red',
					fill: '',
					text: '',
				},
			],
		})
		const shape = only(vertical)
		if (shape.kind !== 'line') throw new Error('line expected')
		expect(shape.from.x).toBeCloseTo(100, 6)
		expect(Math.abs(shape.from.y - shape.to.y)).toBeGreaterThan(100_000)
	})

	it('normalizes boxes and skips items outside the axis', () => {
		const box = only(
			model({
				shape: 'box',
				items: [
					{
						time1: 300,
						price1: 800,
						time2: 100,
						price2: 900,
						color: 'red',
						fill: 'blue',
						text: '',
					},
				],
			}),
		)
		expect(box).toMatchObject({ kind: 'box', left: 100, right: 300, top: 100, bottom: 200 })
		const missing = model({
			items: [
				{
					time1: -5,
					price1: 900,
					time2: 300,
					price2: 800,
					color: 'red',
					fill: '',
					text: '',
				},
			],
		})
		expect(
			projectItem(missing, missing.items[0] ?? missing.items[0]!, PROJECTION),
		).toBeUndefined()
	})

	it('skips notes without text', () => {
		const note = model({
			shape: 'note',
			items: [
				{
					time1: 100,
					price1: 900,
					time2: 100,
					price2: 900,
					color: 'red',
					fill: '',
					text: '',
				},
			],
		})
		expect(projectModel(note, PROJECTION)).toEqual([])
	})
})

describe('hit testing', () => {
	it('measures the distance to a segment', () => {
		expect(distanceToSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5)
		expect(distanceToSegment({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5)
		expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5)
	})

	it('hits a line within the tolerance only', () => {
		const shape = only(model({}))
		expect(hitShape(shape, { x: 200, y: 150 }, 4)).toBe(true)
		expect(hitShape(shape, { x: 200, y: 170 }, 4)).toBe(false)
	})

	it('hits the border of an empty box and the whole of a filled box', () => {
		const empty = only(
			model({
				shape: 'box',
				items: [
					{
						time1: 100,
						price1: 900,
						time2: 300,
						price2: 800,
						color: 'red',
						fill: 'rgba(0, 0, 0, 0)',
						text: '',
					},
				],
			}),
		)
		expect(hitShape(empty, { x: 200, y: 150 }, 4)).toBe(false)
		expect(hitShape(empty, { x: 200, y: 101 }, 4)).toBe(true)
		const filled = only(
			model({
				shape: 'box',
				items: [
					{
						time1: 100,
						price1: 900,
						time2: 300,
						price2: 800,
						color: 'red',
						fill: 'rgba(41, 98, 255, 0.15)',
						text: '',
					},
				],
			}),
		)
		expect(hitShape(filled, { x: 200, y: 150 }, 4)).toBe(true)
	})

	it('places the text of a note around its point', () => {
		const note = only(
			model({
				shape: 'note',
				place: 'above',
				items: [
					{
						time1: 100,
						price1: 900,
						time2: 100,
						price2: 900,
						color: 'red',
						fill: '',
						text: 'abc',
					},
				],
			}),
		)
		if (note.kind !== 'note') throw new Error('note expected')
		const rect = noteRect(note, 30)
		expect(rect.bottom).toBeLessThan(note.at.y)
		expect(rect.left).toBeLessThan(note.at.x)
		expect(rect.right).toBeGreaterThan(note.at.x)
		expect(hitShape(note, { x: note.at.x, y: rect.top + 2 }, 4)).toBe(true)
	})
})

const item = (time: number, price: number, text = '') => ({
	time1: time,
	price1: price,
	time2: time,
	price2: price,
	color: 'red',
	fill: 'blue',
	text,
})

describe('paths and cells', () => {
	it('joins the vertices of a path into one shape', () => {
		const path = model({
			shape: 'path',
			closed: true,
			items: [item(10, 900), item(50, 800), item(90, 850)],
		})
		const [shape] = projectModel(path, PROJECTION)
		expect(shape).toMatchObject({ kind: 'path', closed: true })
		expect(shape?.kind === 'path' ? shape.points : []).toHaveLength(3)
		expect(shape && hitShape(shape, { x: 30, y: 150 }, 3)).toBe(true)
	})

	it('lays cells out as a grid pinned to a corner', () => {
		const cells = model({
			shape: 'cell',
			corner: 'topLeft',
			items: [item(0, 0, 'A'), item(1, 0, 'B'), item(0, 1, 'C')],
		})
		const shapes = projectModels([cells], PROJECTION)
		const rects = shapes.flatMap((shape) => (shape.kind === 'cell' ? [shape.rect] : []))
		expect(rects).toHaveLength(3)
		expect(rects[0]?.left).toBe(8)
		expect(rects[0]?.top).toBe(8)
		expect(rects[1]?.left).toBe(rects[0]?.right)
		expect(rects[2]?.top).toBe(rects[0]?.bottom)
	})

	it('pins a bottom-right table to the far corner', () => {
		const cells = model({ shape: 'cell', corner: 'bottomRight', items: [item(0, 0, 'A')] })
		const [shape] = projectModels([cells], PROJECTION)
		expect(shape?.kind === 'cell' ? [shape.rect.right, shape.rect.bottom] : []).toEqual([
			792, 592,
		])
	})
})
