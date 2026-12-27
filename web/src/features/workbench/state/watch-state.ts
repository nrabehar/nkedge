import type { WatchItem, WatchList, WatchSort, WorkbenchState } from './workbench-state'

export type Change = { percent: number }

const patchList = (
	state: WorkbenchState,
	id: string,
	change: (list: WatchList) => WatchList,
): WorkbenchState => ({
	...state,
	watchlists: state.watchlists.map((list) => (list.id === id ? change(list) : list)),
})

const isFollowed = (state: WorkbenchState, id: string): boolean =>
	state.watchlist.some((item) => item.id === id)

const follow = (state: WorkbenchState, item: WatchItem): WorkbenchState =>
	isFollowed(state, item.id) ? state : { ...state, watchlist: [...state.watchlist, item] }

const unfollow = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	watchlist: state.watchlist.filter((item) => item.id !== id),
	watchlists: state.watchlists.map((list) =>
		list.members.includes(id)
			? { ...list, members: list.members.filter((member) => member !== id) }
			: list,
	),
})

export const toggleWatch = (state: WorkbenchState, item: WatchItem): WorkbenchState =>
	isFollowed(state, item.id) ? unfollow(state, item.id) : follow(state, item)

export const openList = (state: WorkbenchState): WatchList | undefined =>
	state.watchlists.find((list) => list.id === state.watchView.list)

export const showList = (state: WorkbenchState, list: string | undefined): WorkbenchState => ({
	...state,
	watchView: { ...state.watchView, list },
})

export const sortWatch = (state: WorkbenchState, sort: WatchSort): WorkbenchState => ({
	...state,
	watchView: { ...state.watchView, sort },
})

export const addList = (state: WorkbenchState, name: string, id: string): WorkbenchState => {
	const label = name.trim()
	if (label === '') return state
	return showList(
		{ ...state, watchlists: [...state.watchlists, { id, name: label, members: [] }] },
		id,
	)
}

export const renameList = (state: WorkbenchState, id: string, name: string): WorkbenchState => {
	const label = name.trim()
	return label === '' ? state : patchList(state, id, (list) => ({ ...list, name: label }))
}

export const removeList = (state: WorkbenchState, id: string): WorkbenchState => {
	const next = { ...state, watchlists: state.watchlists.filter((list) => list.id !== id) }
	return state.watchView.list === id ? showList(next, undefined) : next
}

export const toggleMember = (
	state: WorkbenchState,
	listId: string,
	item: WatchItem,
): WorkbenchState =>
	patchList(follow(state, item), listId, (list) => ({
		...list,
		members: list.members.includes(item.id)
			? list.members.filter((member) => member !== item.id)
			: [...list.members, item.id],
	}))

export const watchedIn = (state: WorkbenchState): readonly WatchItem[] => {
	const list = openList(state)
	if (!list) return state.watchlist
	const known = new Map(state.watchlist.map((item) => [item.id, item]))
	return list.members.flatMap((id) => known.get(id) ?? [])
}

const movedTo = <Item>(items: readonly Item[], from: number, to: number): Item[] => {
	const rest = items.filter((_, index) => index !== from)
	return [...rest.slice(0, to), ...items.slice(from, from + 1), ...rest.slice(to)]
}

export const moveWatch = (state: WorkbenchState, id: string, targetId: string): WorkbenchState => {
	const ids = watchedIn(state).map((item) => item.id)
	const from = ids.indexOf(id)
	const to = ids.indexOf(targetId)
	if (from === -1 || to === -1 || from === to) return state
	const list = openList(state)
	return list
		? patchList(state, list.id, (current) => ({ ...current, members: movedTo(ids, from, to) }))
		: { ...state, watchlist: movedTo(state.watchlist, from, to) }
}

export const sortedWatch = (
	items: readonly WatchItem[],
	sort: WatchSort,
	changes: ReadonlyMap<string, Change>,
): readonly WatchItem[] => {
	if (sort === 'mine') return items
	if (sort === 'name') return items.toSorted((a, b) => a.symbol.localeCompare(b.symbol))
	const sign = sort === 'rise' ? -1 : 1
	return items.toSorted((a, b) => {
		const left = changes.get(a.id)
		const right = changes.get(b.id)
		if (!left || !right) return Number(!left) - Number(!right)
		return sign * (left.percent - right.percent)
	})
}

export const neighbour = (
	items: readonly WatchItem[],
	currentId: string | undefined,
	direction: 1 | -1,
): string | undefined => {
	if (items.length === 0) return undefined
	const at = items.findIndex((item) => item.id === currentId)
	const next = at === -1 ? (direction === 1 ? 0 : items.length - 1) : at + direction
	return items.at(next % items.length)?.id
}
