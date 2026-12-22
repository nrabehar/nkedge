import { analyze, exportMql5, exportPine, run } from '@nkedge/script'
import type { Candle } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { BUNDLED_TOOLS } from './bundled-library'

const START = Date.UTC(2026, 0, 1)
const HOUR = 3_600_000

const candles = (): Candle[] =>
	Array.from({ length: 200 }, (_, index) => {
		const close = 100 + Math.sin(index / 9) * 8
		return {
			time: START + index * HOUR,
			open: close - 0.4,
			high: close + 1.1,
			low: close - 1.2,
			close,
			volume: 1000,
		}
	})

describe.each(BUNDLED_TOOLS)('$name', (builtin) => {
	const analysis = analyze(builtin.source)
	const anchors = Object.fromEntries(
		analysis.anchors.map((name, index): [string, [number, number]] => [
			name,
			[START + (60 + index * 25) * HOUR, 100 + index * 4 - (index % 2) * 7],
		]),
	)

	it('compiles as a tool without errors or warnings', () => {
		expect(analysis.diagnostics).toEqual([])
		expect(analysis.script.kind).toBe('tool')
		expect(analysis.anchors.length).toBeGreaterThan(0)
	})

	it('draws once its anchors are placed', () => {
		const result = run(analysis, candles(), { anchors, symbol: { mintick: 0.01 } })
		expect(result.error).toBeUndefined()
		const items = result.outputs.flatMap((output) =>
			output.kind === 'draw' ? output.items : [],
		)
		expect(items.length).toBeGreaterThan(0)
		for (const item of items) {
			expect([item.x1, item.y1, item.x2, item.y2].every(Number.isFinite)).toBe(true)
		}
	})

	it('draws nothing before the anchors are placed', () => {
		const result = run(analysis, candles())
		const items = result.outputs.flatMap((output) =>
			output.kind === 'draw' ? output.items : [],
		)
		expect(items).toEqual([])
	})

	it('exports to Pine and MQL5 without errors', () => {
		for (const exported of [exportPine(analysis), exportMql5(analysis)]) {
			expect(exported.diagnostics.filter((item) => item.severity === 'error')).toEqual([])
			expect(exported.code).not.toBe('')
		}
	})
})
