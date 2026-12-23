import type { WatchItem, WorkbenchState } from './workbench-state'

export const addCompare = (
	state: WorkbenchState,
	item: WatchItem,
	most: number,
): WorkbenchState => {
	if (item.id === state.instrumentId) return state
	if (state.compare.some((entry) => entry.id === item.id)) return state
	if (state.compare.length >= most) return state
	return { ...state, compare: [...state.compare, item] }
}

export const removeCompare = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	compare: state.compare.filter((entry) => entry.id !== id),
})
