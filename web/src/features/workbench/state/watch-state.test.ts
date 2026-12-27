import { describe, expect, it } from 'vitest'

import { DEFAULT_STATE } from './workbench-state'
import type { WorkbenchState } from './workbench-state'
import {
	addList,
	moveWatch,
	neighbour,
	removeList,
	sortedWatch,
	toggleMember,
	toggleWatch,
	watchedIn,
} from './watch-state'

const item = (id: string) => ({ id, symbol: id.toUpperCase(), name: id })
const base: WorkbenchState = {
	...DEFAULT_STATE,
	watchlist: [item('eur'), item('gold'), item('btc')],
}
const ids = (state: WorkbenchState) => watchedIn(state).map((entry) => entry.id)
const withList = toggleMember(
	toggleMember(addList(base, ' Swing ', 'one'), 'one', item('btc')),
	'one',
	item('eur'),
)

describe('watch lists', () => {
	it('opens a new list and shows only its markets', () => {
		expect(withList.watchlists[0]?.name).toBe('Swing')
		expect(ids(withList)).toEqual(['btc', 'eur'])
	})

	it('follows a market that is added to a list directly', () => {
		expect(toggleMember(withList, 'one', item('oil')).watchlist).toHaveLength(4)
	})

	it('leaves every list when a market is no longer followed', () => {
		expect(ids(toggleWatch(withList, item('btc')))).toEqual(['eur'])
	})

	it('keeps the markets and shows them all when the open list is deleted', () => {
		expect(ids(removeList(withList, 'one'))).toEqual(['eur', 'gold', 'btc'])
	})

	it('moves a market up and down in the list on screen only', () => {
		expect(ids(moveWatch(base, 'btc', 'eur'))).toEqual(['btc', 'eur', 'gold'])
		expect(ids(moveWatch(base, 'eur', 'gold'))).toEqual(['gold', 'eur', 'btc'])
		const moved = moveWatch(withList, 'btc', 'eur')
		expect(ids(moved)).toEqual(['eur', 'btc'])
		expect(moved.watchlist).toEqual(base.watchlist)
	})

	it('sorts by move and leaves markets without a price last', () => {
		const changes = new Map([
			['eur', { percent: -1 }],
			['btc', { percent: 2 }],
		])
		const order = (sort: 'rise' | 'fall') =>
			sortedWatch(base.watchlist, sort, changes).map((entry) => entry.id)
		expect(order('rise')).toEqual(['btc', 'eur', 'gold'])
		expect(order('fall')).toEqual(['eur', 'btc', 'gold'])
	})

	it('goes round the list from the market on screen', () => {
		expect(neighbour(base.watchlist, 'btc', 1)).toBe('eur')
		expect(neighbour(base.watchlist, 'eur', -1)).toBe('btc')
		expect(neighbour(base.watchlist, undefined, 1)).toBe('eur')
	})
})
