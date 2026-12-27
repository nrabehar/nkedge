import { describe, expect, it } from 'vitest'

import { DEFAULT_STATE } from './workbench-state'
import type { WorkbenchState } from './workbench-state'
import {
	joinParts,
	parsePlace,
	parseShared,
	placeOf,
	sameShared,
	sharedOf,
} from './workbench-parts'

const state: WorkbenchState = {
	...DEFAULT_STATE,
	instrumentId: 'gold',
	resolution: 'M5',
	currency: 'EUR',
	watchlist: [{ id: 'gold', symbol: 'GOLD', name: 'Gold' }],
}

describe('workbench parts', () => {
	it('keeps the open market on this device and shares the work', () => {
		expect(sharedOf(state)).not.toHaveProperty('instrumentId')
		expect(sharedOf(state).watchlist).toHaveLength(1)
		expect(placeOf(state).instrumentId).toBe('gold')
	})

	it('rebuilds the same state from both parts', () => {
		const parts = JSON.parse(JSON.stringify([sharedOf(state), placeOf(state)])) as unknown[]
		expect(joinParts(parseShared(parts[0]), parsePlace(parts[1]))).toEqual(state)
	})

	it('survives broken or missing storage', () => {
		expect(joinParts(parseShared('x'), parsePlace(undefined))).toEqual(DEFAULT_STATE)
	})

	it('knows when only the place changed', () => {
		expect(sameShared(state, { ...state, instrumentId: 'silver' })).toBe(true)
		expect(sameShared(state, { ...state, volume: !state.volume })).toBe(false)
	})
})
