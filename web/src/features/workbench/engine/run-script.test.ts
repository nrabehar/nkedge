import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { compileScript, executeScript } from './run-script'
import { symbolFor } from './script-symbol'

const bars: Bar[] = Array.from({ length: 30 }, (_, index) => ({
	time: 1_700_000_000 + index * 3600,
	open: 100 + index,
	high: 102 + index,
	low: 99 + index,
	close: 101 + index,
	volume: 10,
}))

describe('compileScript', () => {
	it('reports syntax errors without running', () => {
		const compiled = compileScript('indicator "X"\nshow ???')
		expect(compiled.runnable).toBe(false)
		expect(compiled.diagnostics.some((item) => item.severity === 'error')).toBe(true)
	})

	it('refuses scripts that are not indicators', () => {
		const compiled = compileScript('library "Lib"\nfn double(x: number) -> number { x * 2 }')
		expect(compiled.runnable).toBe(false)
		expect(compiled.diagnostics.at(-1)?.code).toBe('W001')
	})
})

describe('compileScript for tools', () => {
	it('runs tools with their anchors', () => {
		const compiled = compileScript('tool "T"\nanchor a\ndraw note a as "x"')
		expect(compiled.runnable).toBe(true)
		expect(compiled.tool).toBe(true)
		const first = bars[3]?.time ?? 0
		const run = executeScript(
			compiled.analysis,
			bars,
			3600,
			{},
			symbolFor('EURUSD', undefined),
			{
				a: [first * 1000, 5],
			},
		)
		expect(run.models[0]).toMatchObject({ kind: 'draw', shape: 'note' })
	})

	it('draws nothing while the anchors are not placed', () => {
		const compiled = compileScript('tool "T"\nanchor a\ndraw note a as "x"')
		const run = executeScript(compiled.analysis, bars, 3600, {}, symbolFor('EURUSD', undefined))
		expect(run.models[0]?.kind === 'draw' ? run.models[0].items : undefined).toEqual([])
	})
})

describe('executeScript', () => {
	it('turns a script into render models on the bar times', () => {
		const compiled = compileScript(
			'indicator "Mean"\nparam length = 5\nshow sma(close, length)\n',
		)
		expect(compiled.runnable).toBe(true)
		const first = executeScript(
			compiled.analysis,
			bars,
			3600,
			{},
			symbolFor('EURUSD', undefined),
		)
		const line = first.models[0]
		expect(line?.kind).toBe('line')
		if (line?.kind !== 'line') return
		expect(line.points.find((point) => point.value !== undefined)?.time).toBe(bars[4]?.time)
		const wider = executeScript(
			compiled.analysis,
			bars,
			3600,
			{ length: 10 },
			symbolFor('EURUSD', undefined),
		)
		const other = wider.models[0]
		expect(
			other?.kind === 'line' &&
				other.points.filter((point) => point.value !== undefined).length,
		).toBe(21)
	})

	it('returns nothing for an empty chart', () => {
		const compiled = compileScript('indicator "Mean"\nshow sma(close, 5)\n')
		expect(
			executeScript(compiled.analysis, [], 3600, {}, symbolFor('X', undefined)).models,
		).toEqual([])
	})
})

describe('executeScript sessions', () => {
	it('reads sessions in the timezone of the symbol', () => {
		const compiled = compileScript(
			'indicator "S"\nshow if inSession("0900-1200") { 1 } else { 0 }',
		)
		const inNewYork = executeScript(
			compiled.analysis,
			bars,
			3600,
			{},
			symbolFor('X', 'America/New_York'),
		)
		const inTokyo = executeScript(
			compiled.analysis,
			bars,
			3600,
			{},
			symbolFor('X', 'Asia/Tokyo'),
		)
		expect(inNewYork.models).not.toEqual(inTokyo.models)
	})
})
