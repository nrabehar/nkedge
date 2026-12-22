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
			fade: 'none',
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

	it('turns drawings into models in seconds with per-item colors', () => {
		const output: Output = {
			kind: 'draw',
			id: 7,
			title: 'Line',
			shape: 'line',
			color: 0xff0000ff,
			fill: 0x00000000,
			border: 0x00000000,
			detail: false,
			width: 2,
			style: 'dashed',
			extend: 'right',
			arrow: 'end',
			size: 'normal',
			place: 'right',
			corner: 'topRight',
			closed: false,
			items: [
				{
					bar: 3,
					x1: 100_000,
					y1: 5,
					x2: 280_000,
					y2: 7,
					color: undefined,
					fill: undefined,
					text: '',
				},
				{
					bar: 3,
					x1: 160_000,
					y1: 1,
					x2: 220_000,
					y2: 2,
					color: 0x00ff00ff,
					fill: undefined,
					text: 'x',
				},
			],
		}
		const [model] = buildRenderModels([output], TIMES, 60)
		expect(model).toMatchObject({
			kind: 'draw',
			shape: 'line',
			style: 'dashed',
			extend: 'right',
		})
		expect(model?.kind === 'draw' ? model.items : []).toEqual([
			{
				time1: 100,
				price1: 5,
				time2: 280,
				price2: 7,
				color: 'rgb(255, 0, 0)',
				fill: 'rgba(0, 0, 0, 0)',
				text: '',
			},
			{
				time1: 160,
				price1: 1,
				time2: 220,
				price2: 2,
				color: 'rgb(0, 255, 0)',
				fill: 'rgba(0, 0, 0, 0)',
				text: 'x',
			},
		])
	})

	it('turns candle outputs into points with per-bar colors and skips gaps', () => {
		const output: Output = {
			kind: 'candle',
			id: 9,
			title: 'C',
			style: 'candles',
			color: 0xff0000ff,
			wick: 0x00ff00ff,
			border: 0x00000000,
			colors: [undefined, 0x0000ffff],
			wicks: [],
			borders: [],
			open: [1, 2, Number.NaN],
			high: [3, 4, 5],
			low: [0, 1, 2],
			close: [2, 3, 4],
		}
		const [model] = buildRenderModels([output], [100, 160, 220], 60)
		expect(model).toMatchObject({ kind: 'candle', style: 'candles' })
		const points = model?.kind === 'candle' ? model.points : []
		expect(points).toHaveLength(2)
		expect(points[0]).toMatchObject({ color: 'rgb(255, 0, 0)', wick: 'rgb(0, 255, 0)' })
		expect(points[1]?.color).toBe('rgb(0, 0, 255)')
	})
})
