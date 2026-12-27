import type { ResolutionCode } from '../engine/resolutions'

import type { ChartKind, LayoutId, PaneState, SavedLayout, WorkbenchState } from './workbench-state'

export const LAYOUT_PANES: Record<LayoutId, number> = {
	single: 0,
	cols2: 1,
	rows2: 1,
	cols3: 2,
	rows3: 2,
	grid4: 3,
	grid6: 5,
	grid8: 7,
}

export const extraPaneCount = (layout: LayoutId): number => LAYOUT_PANES[layout]

const seedPane = (state: WorkbenchState): PaneState => ({
	instrumentId: state.instrumentId,
	resolution: state.resolution,
	chartType: state.chartType,
})

export const setLayout = (state: WorkbenchState, layout: LayoutId): WorkbenchState => {
	const wanted = extraPaneCount(layout)
	const panes = state.panes.slice(0, wanted)
	while (panes.length < wanted) panes.push(seedPane(state))
	return { ...state, layout, panes }
}

export const setSync = (
	state: WorkbenchState,
	key: keyof WorkbenchState['sync'],
	value: boolean,
): WorkbenchState => ({ ...state, sync: { ...state.sync, [key]: value } })

export const effectivePane = (state: WorkbenchState, index: number): PaneState => {
	const pane = state.panes[index] ?? seedPane(state)
	return {
		instrumentId: state.sync.symbol
			? state.instrumentId
			: (pane.instrumentId ?? state.instrumentId),
		resolution: state.sync.interval ? state.resolution : pane.resolution,
		chartType: pane.chartType,
	}
}

const patchPane = (
	state: WorkbenchState,
	index: number,
	change: Partial<PaneState>,
): WorkbenchState => ({
	...state,
	panes: state.panes.map((pane, at) => (at === index ? { ...pane, ...change } : pane)),
})

export const setPaneSymbol = (
	state: WorkbenchState,
	index: number,
	instrumentId: string,
): WorkbenchState =>
	state.sync.symbol ? { ...state, instrumentId } : patchPane(state, index, { instrumentId })

export const setPaneResolution = (
	state: WorkbenchState,
	index: number,
	resolution: ResolutionCode,
): WorkbenchState =>
	state.sync.interval ? { ...state, resolution } : patchPane(state, index, { resolution })

export const setPaneChartType = (
	state: WorkbenchState,
	index: number,
	chartType: ChartKind,
): WorkbenchState => patchPane(state, index, { chartType })

export const promotePane = (state: WorkbenchState, index: number): WorkbenchState => {
	const chosen = effectivePane(state, index)
	return {
		...patchPane(state, index, seedPane(state)),
		instrumentId: chosen.instrumentId,
		resolution: chosen.resolution,
		chartType: chosen.chartType,
	}
}

export const saveLayout = (
	state: WorkbenchState,
	name: string,
	id: string,
	most: number,
): WorkbenchState => {
	const label = name.trim()
	if (label === '') return state
	const saved: SavedLayout = {
		id,
		name: label,
		layout: state.layout,
		panes: state.panes,
		sync: state.sync,
		instrumentId: state.instrumentId,
		resolution: state.resolution,
	}
	const others = state.layouts.filter((item) => item.name !== label)
	return { ...state, layouts: [...others, saved].slice(-most) }
}

export const applySavedLayout = (state: WorkbenchState, id: string): WorkbenchState => {
	const saved = state.layouts.find((item) => item.id === id)
	if (!saved) return state
	return setLayout(
		{
			...state,
			panes: saved.panes,
			sync: saved.sync,
			resolution: saved.resolution,
			instrumentId: saved.instrumentId ?? state.instrumentId,
		},
		saved.layout,
	)
}

export const removeSavedLayout = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	layouts: state.layouts.filter((item) => item.id !== id),
})
