import { run } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { withRule } from '#/notifications'

import { compileCached } from './compile-cache'
import { drawingChoice, drawingOfAlert, followsDrawing } from './drawing-alert'
import type { DrawingScene } from './drawing-alert'
import type { DrawModel } from './render-model'

const HOUR = 3600
const MONDAY = Date.UTC(2026, 11, 21) / 1000

const barAt = (time: number, close: number) => ({
	time,
	open: close,
	high: close,
	low: close,
	close,
	volume: 1,
})

const flat = (from: number, count: number, close: number) =>
	Array.from({ length: count }, (_, at) => barAt(from + at * HOUR, close))

const model = (shape: 'line' | 'box', from: number, low: number, to: number, high: number) =>
	({
		kind: 'draw',
		id: 1,
		title: 'Trend line',
		shape,
		border: '',
		detail: false,
		width: 1,
		style: 'solid',
		extend: 'none',
		arrow: 'none',
		size: 'small',
		place: 'right',
		corner: 'topLeft',
		closed: false,
		items: [
			{ time1: from, price1: low, time2: to, price2: high, color: '', fill: '', text: '' },
		],
	}) satisfies DrawModel

const scene = (count: number, logScale = false): DrawingScene => ({
	bars: flat(MONDAY, count, 100),
	step: HOUR,
	logScale,
	price: 'bid',
	names: {
		price: 'The price',
		hint: '',
		top: (name) => `${name}: top`,
		bottom: (name) => `${name}: low`,
	},
})

const anchors = { a: [MONDAY * 1000, 100] as [number, number] }

const choiceOf = (models: DrawModel[], where: DrawingScene) =>
	drawingChoice({ drawing: { id: 'x', anchors }, name: 'Trend line', models }, where)

const values = (script: string, bars: readonly ReturnType<typeof barAt>[], step = HOUR) => {
	const { analysis, runnable } = compileCached(script)
	expect(runnable).toBe(true)
	const result = run(
		analysis,
		bars.map((bar) => ({ ...bar, time: bar.time * 1000 })),
		{ symbol: { ticker: 'X', timezone: 'UTC', timeframeSeconds: step, mintick: 0.01 } },
	)
	const [series] = result.outputs
	return { alerts: result.alerts, line: series?.kind === 'series' ? series.values : [] }
}

describe('alert on a drawing', () => {
	it('continues a line at the slope seen on the chart', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 110)
		const choice = choiceOf([line], scene(21))
		const { line: drawn } = values(
			choice?.condition.script ?? '',
			flat(MONDAY + 15 * HOUR, 11, 100),
		)
		expect(drawn[5]).toBeCloseTo(120)
		expect(drawn[10]).toBeCloseTo(125)
		expect(drawn[0]).toBeCloseTo(115)
	})

	it('still knows the line when its bars are no longer loaded', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 110)
		const script = choiceOf([line], scene(21))?.condition.script ?? ''
		const sameWeek = values(script, flat(MONDAY + 40 * HOUR, 2, 100)).line
		expect(sameWeek[0]).toBeCloseTo(140)
		const nextWeek = values(script, flat(MONDAY + 7 * 24 * HOUR, 2, 100)).line
		expect(nextWeek[0]).toBeCloseTo(100 + 7 * 24 - 48)
	})

	it('keeps the same speed on another interval', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 110)
		const script = choiceOf([line], scene(21))?.condition.script ?? ''
		const half = Array.from({ length: 5 }, (_, at) =>
			barAt(MONDAY + 20 * HOUR + at * 1800, 100),
		)
		expect(values(script, half, 1800).line[4]).toBeCloseTo(122)
	})

	it('bends with a logarithmic scale', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 200)
		const script = choiceOf([line], scene(11, true))?.condition.script ?? ''
		const { line: drawn } = values(script, flat(MONDAY + 10 * HOUR, 11, 100))
		expect(drawn[10]).toBeCloseTo(400)
	})

	it('rings when the price crosses the line', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 110)
		const choice = choiceOf([line], scene(21))
		const target = choice?.lines?.targets[0]
		const price = choice?.lines?.lines[0]
		if (!choice || !target || !price) throw new Error('no choice')
		const { script } = withRule(choice.condition, {
			line: price,
			target,
			direction: 'up',
			value: '',
		})
		const bars = flat(MONDAY + 18 * HOUR, 6, 100)
		bars.push(barAt(MONDAY + 24 * HOUR, 130))
		expect(values(script, bars).alerts.map(({ bar }) => bar)).toEqual([6])
	})

	it('offers both edges of a box and nothing for a vertical line', () => {
		const box = choiceOf([model('box', MONDAY, 100, MONDAY + HOUR, 110)], scene(5))
		expect(box?.lines?.targets.map(({ name }) => name)).toEqual([
			'Trend line: top',
			'Trend line: low',
		])
		expect(choiceOf([model('line', MONDAY, 100, MONDAY, 110)], scene(5))).toBeUndefined()
	})

	it('knows when the drawing has moved', () => {
		const line = model('line', MONDAY, 100, MONDAY + 10 * HOUR, 110)
		const { script, scriptId } = choiceOf([line], scene(21))?.condition ?? {
			script: '',
			scriptId: '',
		}
		expect(drawingOfAlert(scriptId)).toBe('x')
		expect(drawingOfAlert('builtin:rsi')).toBeUndefined()
		expect(followsDrawing(script, anchors, false)).toBe(true)
		expect(followsDrawing(script, { a: [MONDAY * 1000, 101] }, false)).toBe(false)
	})
})
