import { describe, expect, it } from 'vitest'

import { effectivePane, setLayout, setPaneResolution, setPaneSymbol, setSync } from './layout-state'
import { DEFAULT_STATE, parseState } from './workbench-state'
import type { WorkbenchState } from './workbench-state'

const base: WorkbenchState = { ...DEFAULT_STATE, instrumentId: 'a', resolution: 'H1' }

describe('layout state', () => {
	it('creates one extra pane per additional cell, seeded from the main chart', () => {
		const grid = setLayout(base, 'grid4')
		expect(grid.panes).toHaveLength(3)
		expect(grid.panes[0]).toEqual({ instrumentId: 'a', resolution: 'H1', chartType: 'candles' })
		expect(setLayout(grid, 'single').panes).toHaveLength(0)
	})
	it('keeps existing panes when the layout shrinks', () => {
		const grid = setPaneSymbol(setLayout(base, 'grid4'), 0, 'b')
		expect(setLayout(grid, 'cols2').panes[0]?.instrumentId).toBe('b')
	})
	it('follows the main interval when interval sync is on and the symbol when it is off', () => {
		const state = setPaneSymbol(setLayout(base, 'cols2'), 0, 'b')
		const moved = { ...state, resolution: 'D1' as const }
		const pane = effectivePane(moved, 0)
		expect(pane.resolution).toBe('D1')
		expect(pane.instrumentId).toBe('b')
	})
	it('writes to the main chart when the setting is synced', () => {
		const synced = setSync(setLayout(base, 'cols2'), 'symbol', true)
		expect(setPaneSymbol(synced, 0, 'c').instrumentId).toBe('c')
		expect(setPaneResolution(synced, 0, 'M5').resolution).toBe('M5')
		expect(effectivePane(synced, 0).instrumentId).toBe('a')
	})
	it('parses legacy stored state without layout fields', () => {
		const { layout: _l, panes: _p, sync: _s, ...legacy } = DEFAULT_STATE
		const parsed = parseState(legacy)
		expect(parsed.layout).toBe('single')
		expect(parsed.sync).toEqual({ symbol: false, interval: true })
	})
})
