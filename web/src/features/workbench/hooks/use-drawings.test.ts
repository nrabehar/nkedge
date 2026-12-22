import { symbolFor } from '../engine/script-symbol'
import { describe, expect, it } from 'vitest'

import type { Bar } from '../engine/bar'
import type { Drawing } from '../state/workbench-state'

import { runDrawings } from './use-drawings'

const bars: Bar[] = Array.from({ length: 60 }, (_, index) => ({
	time: 1_700_000_000 + index * 3600,
	open: 100 + index,
	high: 102 + index,
	low: 99 + index,
	close: 101 + index,
	volume: 10,
}))

const drawing = (overrides: Partial<Drawing> = {}): Drawing => ({
	id: 'd1',
	scriptId: 'builtin:tool:trend',
	anchors: {
		a: [(bars[10]?.time ?? 0) * 1000, 110],
		b: [(bars[40]?.time ?? 0) * 1000, 140],
	},
	params: {},
	visible: true,
	locked: false,
	...overrides,
})

describe('runDrawings', () => {
	it('turns a tool and its anchors into a drawing model in seconds', () => {
		const [report] = runDrawings([drawing()], [], bars, 3600, symbolFor('EURUSD', undefined))
		expect(report?.status).toBe('ok')
		expect(report?.anchors).toEqual(['a', 'b'])
		const [model] = report?.models ?? []
		expect(model?.shape).toBe('line')
		expect(model?.items[0]).toMatchObject({
			time1: bars[10]?.time,
			price1: 110,
			time2: bars[40]?.time,
			price2: 140,
		})
	})

	it('follows the params of the drawing', () => {
		const [report] = runDrawings(
			[drawing({ params: { thickness: 5, look: 'dashed' } })],
			[],
			bars,
			3600,
			symbolFor('EURUSD', undefined),
		)
		expect(report?.models[0]).toMatchObject({ width: 5, style: 'dashed' })
	})

	it('reports missing scripts and scripts that are not tools', () => {
		const [missing, indicator] = runDrawings(
			[drawing({ scriptId: 'nope' }), drawing({ id: 'd2', scriptId: 'builtin:sma' })],
			[],
			bars,
			3600,
			symbolFor('EURUSD', undefined),
		)
		expect(missing?.status).toBe('missing')
		expect(indicator?.status).toBe('invalid')
	})

	it('runs user tools', () => {
		const source = 'tool "Mine"\nanchor p\ndraw note p as "hi"'
		const [report] = runDrawings(
			[drawing({ scriptId: 'u1', anchors: { p: [1_700_000_000_000, 5] } })],
			[{ id: 'u1', name: 'Mine', source }],
			bars,
			3600,
			symbolFor('EURUSD', undefined),
		)
		expect(report?.models[0]?.items[0]?.text).toBe('hi')
	})

	it('reuses the result while nothing changes', () => {
		const first = runDrawings([drawing()], [], bars, 3600, symbolFor('EURUSD', undefined))[0]
		const second = runDrawings([drawing()], [], bars, 3600, symbolFor('EURUSD', undefined))[0]
		expect(second?.models[0]?.items).toBe(first?.models[0]?.items)
	})
})
