import { isSmallScreen } from '$/small-screen'

import type { WatchActions } from '../components/watchlist-panel'
import {
	addList,
	moveWatch,
	removeList,
	renameList,
	showList,
	sortWatch,
	toggleMember,
	toggleWatch,
} from '../state/watch-state'
import { workbenchStore } from '../state/workbench-store'

const { update } = workbenchStore

export const watchActions: WatchActions = {
	select: (instrumentId) =>
		update((current) => ({
			...current,
			instrumentId,
			panels: isSmallScreen() ? { ...current.panels, watchlist: false } : current.panels,
		})),
	toggle: (item) => update((current) => toggleWatch(current, item)),
	member: (listId, item) => update((current) => toggleMember(current, listId, item)),
	move: (id, targetId) => update((current) => moveWatch(current, id, targetId)),
	open: (listId) => update((current) => showList(current, listId)),
	sort: (sort) => update((current) => sortWatch(current, sort)),
	add: (name) => update((current) => addList(current, name, crypto.randomUUID())),
	rename: (listId, name) => update((current) => renameList(current, listId, name)),
	drop: (listId) => update((current) => removeList(current, listId)),
}
