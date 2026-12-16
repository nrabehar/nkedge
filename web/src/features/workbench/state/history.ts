import type { WorkbenchState } from './workbench-state'

export type Slice = Pick<WorkbenchState, 'indicators' | 'drawings' | 'compare'>

export type History = {
	past: readonly Slice[]
	future: readonly Slice[]
	stamp: number
}

export const HISTORY_LIMIT = 100
export const COALESCE_MS = 500

export const EMPTY_HISTORY: History = { past: [], future: [], stamp: 0 }

const sliceOf = (state: WorkbenchState): Slice => ({
	indicators: state.indicators,
	drawings: state.drawings,
	compare: state.compare,
})

const unchanged = (before: WorkbenchState, after: WorkbenchState): boolean =>
	before.indicators === after.indicators &&
	before.drawings === after.drawings &&
	before.compare === after.compare

const restore = (state: WorkbenchState, slice: Slice): WorkbenchState => ({ ...state, ...slice })

export const record = (
	history: History,
	before: WorkbenchState,
	after: WorkbenchState,
	now: number,
): History => {
	if (unchanged(before, after)) return history
	if (history.past.length > 0 && now - history.stamp < COALESCE_MS) {
		return { past: history.past, future: [], stamp: now }
	}
	return {
		past: [...history.past, sliceOf(before)].slice(-HISTORY_LIMIT),
		future: [],
		stamp: now,
	}
}

export type Travel = { state: WorkbenchState; history: History }

export const undo = (history: History, state: WorkbenchState): Travel | undefined => {
	const target = history.past.at(-1)
	if (!target) return undefined
	return {
		state: restore(state, target),
		history: {
			past: history.past.slice(0, -1),
			future: [sliceOf(state), ...history.future],
			stamp: 0,
		},
	}
}

export const redo = (history: History, state: WorkbenchState): Travel | undefined => {
	const [target, ...rest] = history.future
	if (!target) return undefined
	return {
		state: restore(state, target),
		history: {
			past: [...history.past, sliceOf(state)],
			future: rest,
			stamp: 0,
		},
	}
}
