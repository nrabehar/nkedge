import {
	analyze,
	backtest,
	detectStyle,
	exportMql5,
	exportPine,
	run,
	toPythonStyle,
} from '@nkedge/script'
import type { Candle } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { BUNDLED_SCRIPTS } from './bundled-library'

const SESSION_CALL = /\binSession\(/

const candles = (): Candle[] =>
	Array.from({ length: 400 }, (_, index) => {
		const close = 100 + Math.sin(index / 9) * 8 + index * 0.05 + (((index * 37) % 11) - 5) * 0.2
		return {
			time: Date.UTC(2026, 0, 1) + index * 3_600_000,
			open: close - 0.4,
			high: close + 1.1,
			low: close - 1.2,
			close,
			volume: 1000 + (index % 17) * 25,
		}
	})

describe.each(BUNDLED_SCRIPTS)('$name', (builtin) => {
	const analysis = analyze(builtin.source)

	it('is written in Python style and stays there when converted', () => {
		expect(detectStyle(builtin.source)).toBe('python')
		expect(toPythonStyle(builtin.source)).toBe(builtin.source)
	})

	it('compiles without errors', () => {
		expect(analysis.diagnostics.filter((item) => item.severity === 'error')).toEqual([])
	})

	it('runs on candles and produces outputs', () => {
		const result = run(analysis, candles(), { deriveFrames: true })
		expect(result.error).toBeUndefined()
		expect(result.outputs.length).toBeGreaterThan(0)
	})

	it.runIf(builtin.category === 'strategy')('trades on candles', () => {
		const { backtest: result, run: scriptRun } = backtest(analysis, candles(), {
			deriveFrames: true,
		})
		expect(scriptRun.error).toBeUndefined()
		expect(result.trades.length + result.openTrades.length).toBeGreaterThan(0)
		expect(result.equity).toHaveLength(400)
		expect(Number.isFinite(result.metrics.risk.finalEquity)).toBe(true)
	})

	it('exports to Pine without errors', () => {
		const result = exportPine(analysis)
		const errors = result.diagnostics.filter((item) => item.severity === 'error')
		if (SESSION_CALL.test(builtin.source)) {
			expect(errors.map((item) => item.code)).toContain('E100')
			return
		}
		expect(errors).toEqual([])
		expect(result.code).toContain('//@version=6')
	})

	it('exports to MQL5 without errors', () => {
		const result = exportMql5(analysis)
		const errors = result.diagnostics.filter((item) => item.severity === 'error')
		if (SESSION_CALL.test(builtin.source)) {
			expect(errors.map((item) => item.code)).toContain('E100')
			return
		}
		if (builtin.category === 'timeframe' || /\bon\s+[\w"']+\s*[:{]/.test(builtin.source)) {
			expect(errors.map((item) => item.code)).toContain('E101')
			return
		}
		expect(errors).toEqual([])
		expect(result.code).toContain(
			builtin.category === 'strategy' ? 'void OnTick()' : 'int OnCalculate',
		)
	})
})

describe('library', () => {
	it('has unique ids', () => {
		const ids = BUNDLED_SCRIPTS.map((item) => item.id)
		expect(new Set(ids).size).toBe(ids.length)
	})
})
