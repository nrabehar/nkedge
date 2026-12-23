import { describe, expect, it } from 'vitest'

import type { DrawModel } from '../engine/render-model'

import {
	distanceToSegment,
	hitShape,
	noteRect,
	placeNotes,
	projectItem,
	projectModel,
	projectModels,
} from './geometry'
import type { NoteShape, Projection, Rect, Shape } from './geometry'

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

	it('keeps the latest cell of each position when a script redraws it on every bar', () => {
		const cells = model({
			shape: 'cell',
			corner: 'topLeft',
			items: [item(0, 0, 'old'), item(0, 1, 'x'), item(0, 0, 'new')],
		})
		const shapes = projectModels([cells], PROJECTION)
		const texts = shapes.flatMap((shape) => (shape.kind === 'cell' ? [shape.text] : []))
		expect(texts).toEqual(['new', 'x'])
	})

	it('pins a bottom-right table to the far corner', () => {
		const cells = model({ shape: 'cell', corner: 'bottomRight', items: [item(0, 0, 'A')] })
		const [shape] = projectModels([cells], PROJECTION)
		expect(shape?.kind === 'cell' ? [shape.rect.right, shape.rect.bottom] : []).toEqual([
			792, 592,
		])
	})
})

const VIEWPORT = { width: 800, height: 600 }
const measure = (line: string) => line.length * 7
const note = (x: number, y: number, text: string, place: NoteShape['place'] = 'center') => {
	const shape = only(
		model({
			shape: 'note',
			place,
			items: [
				{
					time1: x,
					price1: 1000 - y,
					time2: x,
					price2: 1000 - y,
					color: 'red',
					fill: '',
					text,
				},
			],
		}),
	)
	if (shape.kind !== 'note') throw new Error('note expected')
	return shape
}
const rects = (shapes: Shape[]): Rect[] =>
	shapes.flatMap((shape) => (shape.kind === 'note' ? [shape.rect] : []))

describe('placeNotes', () => {
	it('pulls a note cut by the pane edge back inside', () => {
		const [rect] = rects(placeNotes([note(790, 300, 'Stop: 7.13')], VIEWPORT, measure))
		expect(rect).toMatchObject({ left: 718, right: 800 })
	})

	it('turns a note to the other side of its point when its side is cut', () => {
		const [rect] = rects(placeNotes([note(790, 300, 'Stop: 7.13', 'right')], VIEWPORT, measure))
		expect(rect).toMatchObject({ left: 702, right: 784 })
	})

	it('leaves a note that is entirely off the pane where it is', () => {
		const [rect] = rects(placeNotes([note(900, 300, 'Stop: 7.13', 'right')], VIEWPORT, measure))
		expect(rect?.left).toBe(906)
	})

	it('moves a later note off an earlier one by the shortest way', () => {
		const [first, second] = rects(
			placeNotes([note(400, 300, 'entry'), note(410, 302, 'result')], VIEWPORT, measure),
		)
		expect(first).toMatchObject({ top: 288, bottom: 312 })
		expect(second).toMatchObject({ top: 314, bottom: 338 })
	})

	it('moves the other way when the shortest way leaves the pane', () => {
		const [, second] = rects(
			placeNotes([note(400, 585, 'entry'), note(400, 585, 'result')], VIEWPORT, measure),
		)
		expect(second).toMatchObject({ top: 547, bottom: 571 })
	})
})
