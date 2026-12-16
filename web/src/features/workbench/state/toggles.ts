import type { WorkbenchState } from './workbench-state'

export type PanelName = keyof WorkbenchState['panels']
export type DrawingOption = keyof WorkbenchState['drawingOptions']

export const togglePanel = (state: WorkbenchState, name: PanelName): WorkbenchState => ({
	...state,
	panels: { ...state.panels, [name]: !state.panels[name] },
})

export const toggleDrawingOption = (
	state: WorkbenchState,
	name: DrawingOption,
): WorkbenchState => ({
	...state,
	drawingOptions: { ...state.drawingOptions, [name]: !state.drawingOptions[name] },
})
