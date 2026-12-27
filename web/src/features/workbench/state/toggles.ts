import type { WorkbenchState } from './workbench-state'

export type PanelName = keyof WorkbenchState['panels']
type ScaleMode = WorkbenchState['scale']
type DrawingOptions = WorkbenchState['drawingOptions']
export type DrawingOption = {
	[Key in keyof DrawingOptions]: DrawingOptions[Key] extends boolean ? Key : never
}[keyof DrawingOptions]

export const togglePanel = (state: WorkbenchState, name: PanelName): WorkbenchState => ({
	...state,
	panels: { ...state.panels, [name]: !state.panels[name] },
})

const SIDE_PANELS = [
	'watchlist',
	'alerts',
	'signals',
	'analysis',
	'fundamentals',
	'objects',
	'data',
	'info',
] as const

export const toggleSidePanel = (state: WorkbenchState, name: PanelName): WorkbenchState => {
	if (!SIDE_PANELS.some((side) => side === name)) return togglePanel(state, name)
	const opening = !state.panels[name]
	const closed = {
		...state.panels,
		watchlist: false,
		alerts: false,
		signals: false,
		analysis: false,
		fundamentals: false,
		objects: false,
		data: false,
		info: false,
	}
	return { ...state, panels: { ...closed, [name]: opening } }
}

export const closeOtherPanels = (state: WorkbenchState, name: PanelName): WorkbenchState => ({
	...state,
	panels: {
		watchlist: false,
		editor: false,
		tester: false,
		alerts: false,
		objects: false,
		data: false,
		info: false,
		paper: false,
		signals: false,
		analysis: false,
		fundamentals: false,
		[name]: state.panels[name],
	},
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

export const toggleFavorite = (state: WorkbenchState, toolId: string): WorkbenchState => ({
	...state,
	favorites: state.favorites.includes(toolId)
		? state.favorites.filter((id) => id !== toolId)
		: [...state.favorites, toolId],
})
