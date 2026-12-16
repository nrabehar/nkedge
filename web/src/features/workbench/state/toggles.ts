import type { WorkbenchState } from './workbench-state'

export type PanelName = keyof WorkbenchState['panels']
type ScaleMode = WorkbenchState['scale']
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

export const toggleScaleMode = (state: WorkbenchState, mode: ScaleMode): WorkbenchState => ({
	...state,
	scale: state.scale === mode ? 'normal' : mode,
})

export const invertScale = (state: WorkbenchState): WorkbenchState => ({
	...state,
	scaleOptions: { ...state.scaleOptions, invert: !state.scaleOptions.invert },
})

export const resetScale = (state: WorkbenchState): WorkbenchState => ({
	...state,
	scaleOptions: { ...state.scaleOptions, auto: true },
})
