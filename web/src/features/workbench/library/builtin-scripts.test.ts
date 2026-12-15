import { analyze, exportMql5, exportPine, run } from '@nkedge/script'
import type { Candle } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { BUILTIN_SCRIPTS } from './builtin-scripts'

const candles = (): Candle[] =>
	Array.from({ length: 400 }, (_, index) => {
		const close = 100 + Math.sin(index / 9) * 8 + index * 0.05
		return {
			time: Date.UTC(2026, 0, 1) + index * 3_600_000,
			open: close - 0.4,
			high: close + 1.1,
			low: close - 1.2,
			close,
			volume: 1000 + (index % 17) * 25,
		}
	})

describe.each(BUILTIN_SCRIPTS)('$name', (builtin) => {
	const analysis = analyze(builtin.source)

	it('compiles without errors', () => {
		expect(analysis.diagnostics.filter((item) => item.severity === 'error')).toEqual([])
	})

	it('runs on candles and produces outputs', () => {
		const result = run(analysis, candles())
		expect(result.error).toBeUndefined()
		expect(result.outputs.length).toBeGreaterThan(0)
	})

	it('exports to Pine without errors', () => {
		const result = exportPine(analysis)
		expect(result.diagnostics.filter((item) => item.severity === 'error')).toEqual([])
		expect(result.code).toContain('//@version=6')
	})

	it('exports to MQL5 without errors', () => {
		const result = exportMql5(analysis)
		const errors = result.diagnostics.filter((item) => item.severity === 'error')
		if (builtin.category === 'timeframe') {
			expect(errors.map((item) => item.code)).toContain('E101')
			return
		}
		expect(errors).toEqual([])
		expect(result.code).toContain('int OnCalculate')
	})
})

describe('library', () => {
	it('has unique ids', () => {
		const ids = BUILTIN_SCRIPTS.map((item) => item.id)
		expect(new Set(ids).size).toBe(ids.length)
	})
})
