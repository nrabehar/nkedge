import { describe, expect, it } from 'vitest'

import type { Track } from '../api/signals-api'
import { makeTrack } from './test-fixtures'
import { sortTracks } from './track-order'

const track = (id: string, status: Track['status'], symbol: string): Track =>
	makeTrack({ id, status, symbol })

describe('sortTracks', () => {
	it('lists live tracks first, then by market', () => {
		const sorted = sortTracks([
			track('a', 'rejected', 'AUDUSD'),
			track('b', 'live', 'GBPUSD'),
			track('c', 'live', 'EURUSD'),
		])
		expect(sorted.map((item) => item.id)).toEqual(['c', 'b', 'a'])
	})
})
