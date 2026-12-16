import type { ResolutionCode } from '../engine/resolutions'

import type { ChartKind, LayoutId, PaneState, WorkbenchState } from './workbench-state'

export const LAYOUT_PANES: Record<LayoutId, number> = {
	single: 0,
	cols2: 1,
	rows2: 1,
	grid4: 3,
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
