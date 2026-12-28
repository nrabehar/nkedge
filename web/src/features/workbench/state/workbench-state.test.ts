import { describe, expect, it } from 'vitest'

import {
	addDrawing,
	addIndicator,
	clearDrawings,
	cloneDrawing,
	DEFAULT_STATE,
	drawingsOf,
	lockedIndicatorIds,
	deleteScript,
	parseState,
	removeDrawing,
	removeIndicator,
	saveScript,
	updateDrawing,
	updateIndicator,
} from './workbench-state'
import { toggleWatch } from './watch-state'

describe('workbench state', () => {
	it('falls back to the defaults on invalid data', () => {
		expect(parseState({ resolution: 'X9' })).toEqual(DEFAULT_STATE)
		expect(parseState(null)).toEqual(DEFAULT_STATE)
	})

	it('round-trips a valid state', () => {
		const state = addIndicator(DEFAULT_STATE, 'builtin:sma', 'a')
		expect(parseState(JSON.parse(JSON.stringify(state)))).toEqual(state)
	})

	it('adds, updates and removes indicators', () => {
		let state = addIndicator(DEFAULT_STATE, 'builtin:sma', 'a')
		state = addIndicator(state, 'builtin:rsi', 'b')
		state = updateIndicator(state, 'a', { visible: false, params: { length: 50 } })
		expect(state.indicators[0]).toMatchObject({ visible: false, params: { length: 50 } })
		expect(removeIndicator(state, 'a').indicators.map((item) => item.id)).toEqual(['b'])
	})

	it('saves a script once and drops its indicators with it', () => {
		let state = saveScript(DEFAULT_STATE, { id: 's', name: 'One', source: 'x' })
		state = saveScript(state, { id: 's', name: 'Two', source: 'y' })
		expect(state.scripts).toEqual([{ id: 's', name: 'Two', source: 'y' }])
		state = addIndicator({ ...state, editing: 's' }, 's', 'i')
		const cleaned = deleteScript(state, 's')
		expect(cleaned.scripts).toEqual([])
		expect(cleaned.indicators).toEqual([])
		expect(cleaned.editing).toBeUndefined()
	})

	it('toggles watchlist entries', () => {
		const item = { id: '1', symbol: 'EURUSD', name: 'Euro' }
		const added = toggleWatch(DEFAULT_STATE, item)
		expect(added.watchlist).toEqual([item])
		expect(toggleWatch(added, item).watchlist).toEqual([])
	})

	describe('drawings', () => {
		const drawing = {
			id: 'd1',
			scriptId: 'builtin:tool:trend',
			anchors: { a: [1000, 5] as [number, number], b: [2000, 7] as [number, number] },
			params: {},
			visible: true,
			locked: false,
		}

		it('keeps them per instrument', () => {
			let state = addDrawing(DEFAULT_STATE, 'eur', drawing)
			state = addDrawing(state, 'btc', { ...drawing, id: 'd2' })
			expect(drawingsOf(state, 'eur').map((item) => item.id)).toEqual(['d1'])
			expect(drawingsOf(state, 'btc').map((item) => item.id)).toEqual(['d2'])
			expect(drawingsOf(state, undefined)).toEqual([])
			expect(drawingsOf(state, 'xau')).toEqual([])
		})

		it('updates, clones, removes and clears', () => {
			let state = addDrawing(DEFAULT_STATE, 'eur', drawing)
			state = updateDrawing(state, 'eur', 'd1', {
				locked: true,
				anchors: { a: [1, 1], b: [2, 2] },
			})
			expect(drawingsOf(state, 'eur')[0]).toMatchObject({
				locked: true,
				anchors: { a: [1, 1] },
			})
			state = cloneDrawing(state, 'eur', 'd1', 'd9')
			expect(drawingsOf(state, 'eur').map((item) => [item.id, item.locked])).toEqual([
				['d1', true],
				['d9', false],
			])
			expect(
				drawingsOf(removeDrawing(state, 'eur', 'd1'), 'eur').map((item) => item.id),
			).toEqual(['d9'])
			expect(drawingsOf(clearDrawings(state, 'eur'), 'eur')).toEqual([])
		})

		it('are removed everywhere with the script that draws them', () => {
			let state = saveScript(DEFAULT_STATE, { id: 's1', name: 'T', source: 'tool "T"' })
			state = addDrawing(state, 'eur', { ...drawing, scriptId: 's1' })
			state = addDrawing(state, 'btc', drawing)
			state = deleteScript(state, 's1')
			expect(drawingsOf(state, 'eur')).toEqual([])
			expect(drawingsOf(state, 'btc')).toHaveLength(1)
		})

		it('load from a state saved before drawings existed', () => {
			const legacy: Record<string, unknown> = { ...DEFAULT_STATE }
			delete legacy['drawings']
			delete legacy['drawingOptions']
			expect(parseState(legacy)).toEqual(DEFAULT_STATE)
		})
	})

	describe('indicator locks', () => {
		const base = addIndicator(DEFAULT_STATE, 'builtin:sma', 'a')

		it('keeps a locked indicator from being removed or reconfigured but lets it hide and unlock', () => {
			const locked = updateIndicator(base, 'a', { locked: true })
			expect(removeIndicator(locked, 'a').indicators).toHaveLength(1)
			const edited = updateIndicator(locked, 'a', { params: { length: 5 }, visible: false })
			expect(edited.indicators[0]).toMatchObject({ params: {}, visible: false, locked: true })
			const unlocked = updateIndicator(edited, 'a', { locked: false })
			expect(removeIndicator(unlocked, 'a').indicators).toHaveLength(0)
		})

		it('locks every indicator when the global option is on', () => {
			const all = {
				...base,
				drawingOptions: { ...base.drawingOptions, lockIndicators: true },
			}
			expect(removeIndicator(all, 'a').indicators).toHaveLength(1)
			expect(lockedIndicatorIds(all.indicators, true).has('a')).toBe(true)
			expect(lockedIndicatorIds(all.indicators, false).has('a')).toBe(false)
		})

		it('reads states saved before locks existed', () => {
			const legacy = JSON.parse(JSON.stringify(base))
			delete legacy.indicators[0].locked
			delete legacy.drawingOptions.lockIndicators
			expect(parseState(legacy)).toEqual(base)
		})
	})
})
