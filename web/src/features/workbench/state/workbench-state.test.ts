import { describe, expect, it } from 'vitest'

import {
	addIndicator,
	DEFAULT_STATE,
	deleteScript,
	parseState,
	removeIndicator,
	saveScript,
	toggleWatch,
	updateIndicator,
} from './workbench-state'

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
})
