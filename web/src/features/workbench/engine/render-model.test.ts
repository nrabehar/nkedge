import type { Output } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { buildRenderModels, timeAt } from './render-model'

const TIMES = [100, 160, 220, 280]

describe('timeAt', () => {
	it('reads known times and extends past the last bar', () => {
		expect(timeAt(TIMES, 1, 60)).toBe(160)
		expect(timeAt(TIMES, 5, 60)).toBe(400)
		expect(timeAt(TIMES, -1, 60)).toBeUndefined()
		expect(timeAt([], 0, 60)).toBeUndefined()
	})
})

describe('buildRenderModels', () => {
	it('turns series into points with gaps, colors and offsets', () => {
		const output: Output = {
			kind: 'series',
			id: 1,
			title: 'x',
			style: 'line',
			width: 2,
			offset: 1,
			color: 0xff0000ff,
			colors: [undefined, 0x00ff00ff],
			values: [1, 2, Number.NaN, 4],
		}
		const [model] = buildRenderModels([output], TIMES, 60)
		expect(model).toEqual({
			kind: 'line',
			id: 1,
			title: 'x',
			style: 'line',
			width: 2,
			color: 'rgb(255, 0, 0)',
			points: [
				{ time: 160, value: 1 },
				{ time: 220, value: 2, color: 'rgb(0, 255, 0)' },
				{ time: 280 },
				{ time: 340, value: 4 },
			],
		})
	})

	it('keeps only the bars of a band where both edges exist', () => {
		const output: Output = {
			kind: 'band',
			id: 2,
			title: 'b',
			color: 0x2962ff1a,
			colors: [],
			upper: [Number.NaN, 5, 6, 7],
			lower: [1, 2, Number.NaN, 4],
		}
		const [model] = buildRenderModels([output], TIMES, 60)
		expect(model?.kind === 'band' ? model.segments.map((item) => item.time) : []).toEqual([
			160, 280,
		])
	})

	it('groups consecutive active bars of a shade into ranges', () => {
		const output: Output = {
			kind: 'shade',
			id: 3,
			title: 's',
			color: 0x00ff0033,
			colors: [],
			active: [true, true, false, true],
		}
		const [model] = buildRenderModels([output], TIMES, 60)
		expect(
			model?.kind === 'shade' ? model.ranges.map((item) => [item.from, item.to]) : [],
		).toEqual([
			[100, 160],
			[280, 280],
		])
	})

	it('places marks on their bars', () => {
		const output: Output = {
			kind: 'mark',
			id: 4,
			title: 'm',
			shape: 'arrowUp',
			place: 'below',
			color: 0x00ff00ff,
			textColor: 0xffffffff,
			text: 'Go',
			size: 'normal',
			bars: [1, 9],
			colors: [],
		}
		const [model] = buildRenderModels([output], TIMES, 60)
		expect(model?.kind === 'mark' ? model.markers.map((item) => item.time) : []).toEqual([160])
	})

	it('passes levels through', () => {
		const output: Output = {
			kind: 'level',
			id: 5,
			title: 'l',
			price: 70,
			color: 0x787b86ff,
			style: 'dotted',
			width: 1,
		}
		expect(buildRenderModels([output], TIMES, 60)[0]).toMatchObject({
			kind: 'level',
			price: 70,
		})
	})
})
