import { describe, expect, it } from 'vitest'

import type { TrackStatus } from '../api/signals-api'
import { trustState } from './trust-state'

const state = (...statuses: TrackStatus[]) => trustState(statuses.map((status) => ({ status })))

describe('trustState', () => {
	it('never says testing once every test is over', () => {
		expect(state('trial', 'rejected', 'waiting')).toEqual({ kind: 'trial', trial: 1, total: 3 })
		expect(state('rejected', 'failed')).toEqual({ kind: 'none', total: 2 })
	})

	it('counts the tests already done', () => {
		expect(state('qualifying', 'rejected', 'trial')).toEqual({
			kind: 'testing',
			done: 2,
			total: 3,
			trial: 1,
		})
	})

	it('puts proven rules first', () => {
		expect(state('live', 'trial', 'qualifying')).toEqual({
			kind: 'proven',
			proven: 1,
			trial: 1,
		})
		expect(state()).toEqual({ kind: 'empty' })
	})
})
