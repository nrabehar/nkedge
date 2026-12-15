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

describe('strategies in the workbench', () => {
	it('are runnable and not tools', () => {
		const compiled = compileScript(SOURCE)
		expect(compiled.runnable).toBe(true)
		expect(compiled.strategy).toBe(true)
		expect(compiled.tool).toBe(false)
	})

	it('give a backtest and chart overlays for the trades', () => {
		const run = executeStrategy(analyze(SOURCE), bars, 3600, {}, 'EURUSD')
		expect(run.error).toBeUndefined()
		expect(run.result?.trades.length).toBeGreaterThan(3)
		const kinds = run.models.map((model) => model.kind)
		expect(kinds).toContain('draw')
		expect(kinds.filter((kind) => kind === 'mark')).toHaveLength(3)
		const lines = run.models.find((model) => model.kind === 'draw')
		expect(lines?.kind === 'draw' ? lines.items.length : 0).toBe(run.result?.trades.length)
	})

	it('apply property overrides on top of the script header', () => {
		const analysis = analyze(SOURCE)
		expect(strategySettings(analysis).capital).toBe(1000)
		expect(strategySettings(analysis, { capital: 5000 }).capital).toBe(5000)
		const run = executeStrategy(analysis, bars, 3600, {}, 'X', { size: 3 })
		expect(run.result?.trades[0]?.qty).toBe(3)
	})

	it('return nothing to show without candles', () => {
		const run = executeStrategy(analyze(SOURCE), [], 3600, {}, 'X')
		expect(run.models).toEqual([])
		expect(run.result).toBeUndefined()
	})
})
