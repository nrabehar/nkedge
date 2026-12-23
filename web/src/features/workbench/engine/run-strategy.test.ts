import { symbolFor } from './script-symbol'
import { analyze } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { compileScript } from './run-script'
import { executeStrategy, strategySettings } from './run-strategy'

const SOURCE = `strategy "Test" { size: 1, sizing: "units", capital: 1000 }
enter long when barIndex % 10 == 0
exit long when barIndex % 10 == 5
`

const bars: Bar[] = Array.from({ length: 60 }, (_, index) => {
	const close = 100 + (index % 10)
	return {
		time: 1_767_571_200 + index * 3600,
		open: close - 0.5,
		high: close + 1,
		low: close - 1,
		close,
		volume: 10,
	}
})

const COLORS = { win: 0x26a69aff, loss: 0xef5350ff }

describe('strategies in the workbench', () => {
	it('are runnable and not tools', () => {
		const compiled = compileScript(SOURCE)
		expect(compiled.runnable).toBe(true)
		expect(compiled.strategy).toBe(true)
		expect(compiled.tool).toBe(false)
	})

	it('give a backtest and chart overlays for the trades', () => {
		const run = executeStrategy(
			analyze(SOURCE),
			bars,
			3600,
			{},
			symbolFor('EURUSD', undefined),
			COLORS,
		)
		expect(run.error).toBeUndefined()
		expect(run.result?.trades.length).toBeGreaterThan(3)
		const kinds = run.models.map((model) => model.kind)
		expect(kinds).toContain('draw')
		expect(kinds.filter((kind) => kind === 'mark')).toHaveLength(3)
		const lines = run.models.find((model) => model.kind === 'draw')
		expect(lines?.kind === 'draw' ? lines.items.length : 0).toBe(run.result?.trades.length)
	})

	it('draw the resting limit and stop orders as levels on the chart', () => {
		const source = `strategy "Orders" { size: 1, sizing: "units", capital: 1000 }
enter long when isLast as "Dip" { limit: close - 5, expire: 4 }
enter short when isLast as "Break" { trigger: low - 2, limit: low - 3 }
`
		const run = executeStrategy(
			analyze(source),
			bars,
			3600,
			{},
			symbolFor('X', undefined),
			COLORS,
		)
		expect(run.result?.pending).toHaveLength(2)
		const levels = run.models.filter((model) => model.kind === 'draw').at(-1)
		const items = levels?.kind === 'draw' ? levels.items : []
		expect(items).toHaveLength(3)
		const last = bars.at(-1)
		expect(items.map((item) => item.price1)).toEqual([
			(last?.close ?? 0) - 5,
			(last?.low ?? 0) - 3,
			(last?.low ?? 0) - 2,
		])
	})

	it('apply property overrides on top of the script header', () => {
		const analysis = analyze(SOURCE)
		expect(strategySettings(analysis).capital).toBe(1000)
		expect(strategySettings(analysis, { capital: 5000 }).capital).toBe(5000)
		const run = executeStrategy(analysis, bars, 3600, {}, symbolFor('X', undefined), COLORS, {
			size: 3,
		})
		expect(run.result?.trades[0]?.qty).toBe(3)
	})

	it('return nothing to show without candles', () => {
		const run = executeStrategy(
			analyze(SOURCE),
			[],
			3600,
			{},
			symbolFor('X', undefined),
			COLORS,
		)
		expect(run.models).toEqual([])
		expect(run.result).toBeUndefined()
	})
})
