import { describe, expect, it } from 'vitest'

import { engineReadout } from './engine-readout'
import { makeTrack } from './test-fixtures'

const record = (closed: number, wins: number) => ({
	closed,
	wins,
	netPercent: 0,
	profitFactor: 1,
})

describe('engineReadout', () => {
	it('sums the live record across tracks', () => {
		const readout = engineReadout([
			makeTrack({ id: 'a', status: 'live', instrumentId: 'x', record: record(4, 3) }),
			makeTrack({ id: 'b', status: 'live', instrumentId: 'x', record: record(6, 2) }),
			makeTrack({ id: 'c', status: 'waiting' }),
			makeTrack({ id: 'd', status: 'rejected' }),
			makeTrack({ id: 'e', status: 'trial', record: record(8, 8) }),
		])
		expect(readout).toEqual({
			live: 2,
			trial: 1,
			testing: 1,
			markets: 1,
			closed: 10,
			winRate: 0.5,
		})
	})

	it('has no win rate before any signal closes', () => {
		expect(engineReadout([]).winRate).toBeUndefined()
	})
})
