import { describe, expect, it } from 'vitest'

import {
	applySavedLayout,
	effectivePane,
	removeSavedLayout,
	saveLayout,
	setLayout,
	setPaneResolution,
	promotePane,
	setPaneSymbol,
	setSync,
} from './layout-state'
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
	it('swaps a small chart with the main one', () => {
		const split = setPaneSymbol(setLayout(base, 'cols2'), 0, 'b')
		const swapped = promotePane(split, 0)
		expect(swapped.instrumentId).toBe('b')
		expect(effectivePane(swapped, 0).instrumentId).toBe('a')
	})

	it('writes to the main chart when the setting is synced', () => {
		const synced = setSync(setLayout(base, 'cols2'), 'symbol', true)
		expect(setPaneSymbol(synced, 0, 'c').instrumentId).toBe('c')
		expect(setPaneResolution(synced, 0, 'M5').resolution).toBe('M5')
		expect(effectivePane(synced, 0).instrumentId).toBe('a')
	})
	it('parses legacy stored state without layout fields', () => {
		const { layout: _l, panes: _p, sync: _s, layouts: _y, ...legacy } = DEFAULT_STATE
		const parsed = parseState(legacy)
		expect(parsed.layout).toBe('single')
		expect(parsed.sync).toEqual({
			symbol: false,
			interval: true,
			cursor: true,
			indicators: true,
			drawings: true,
		})
		expect(parsed.layouts).toEqual([])
	})
	it('keeps older stored sync settings that have no cursor flag', () => {
		const parsed = parseState({ ...DEFAULT_STATE, sync: { symbol: true, interval: false } })
		expect(parsed.sync).toEqual({
			symbol: true,
			interval: false,
			cursor: true,
			indicators: true,
			drawings: true,
		})
	})
	it('builds layouts with up to eight charts', () => {
		expect(setLayout(base, 'grid8').panes).toHaveLength(7)
		expect(setLayout(base, 'cols3').panes).toHaveLength(2)
	})
	it('saves, restores and removes named layouts', () => {
		const grid = setPaneSymbol(setLayout(base, 'grid4'), 1, 'z')
		const saved = saveLayout(grid, '  Majors ', 'id1', 20)
		expect(saved.layouts).toHaveLength(1)
		expect(saveLayout(saved, 'Majors', 'id2', 20).layouts.map((item) => item.id)).toEqual([
			'id2',
		])
		const restored = applySavedLayout(
			{ ...setLayout(saved, 'single'), resolution: 'D1', instrumentId: 'q' },
			'id1',
		)
		expect(restored.layout).toBe('grid4')
		expect(restored.panes[1]?.instrumentId).toBe('z')
		expect(restored.instrumentId).toBe('a')
		expect(restored.resolution).toBe('H1')
		expect(removeSavedLayout(saved, 'id1').layouts).toEqual([])
		expect(saveLayout(base, '   ', 'x', 20).layouts).toEqual([])
	})
})
