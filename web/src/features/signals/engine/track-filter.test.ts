import { describe, expect, it } from 'vitest'

import { makeTrack } from './test-fixtures'
import { filterTracks } from './track-filter'

const tracks = [
	makeTrack({ id: 'a', symbol: 'GOLD', resolution: 'H4', status: 'trial' }),
	makeTrack({ id: 'b', symbol: 'GOLD', resolution: 'M5', status: 'rejected' }),
	makeTrack({ id: 'c', symbol: 'US500', resolution: 'H4', status: 'rejected' }),
]
const frame = (code: string) => (code === 'H4' ? '4 hours' : '5 minutes')
const ids = (group: 'all' | 'stopped' | 'trial', query: string) =>
	filterTracks(tracks, { group, query }, frame).map((track) => track.id)

describe('filterTracks', () => {
	it('finds a market by name and candle length, in any order', () => {
		expect(ids('all', '4 hours gold')).toEqual(['a'])
		expect(ids('all', 'gold m5')).toEqual(['b'])
	})

	it('combines the state and the search', () => {
		expect(ids('stopped', 'h4')).toEqual(['c'])
		expect(ids('trial', '')).toEqual(['a'])
	})
})
