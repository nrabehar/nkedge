import type { Template, WorkbenchState } from './workbench-state'

export const MAX_TEMPLATES = 30

export const saveTemplate = (state: WorkbenchState, name: string, id: string): WorkbenchState => {
	const label = name.trim()
	if (label === '') return state
	const template: Template = {
		id,
		name: label,
		chartType: state.chartType,
		volume: state.volume,
		scale: state.scale,
		indicators: state.indicators.map(({ scriptId, params, visible, properties }) => ({
			scriptId,
			params,
			visible,
			...(properties ? { properties } : {}),
		})),
	}
	const others = state.templates.filter((item) => item.name !== label)
	return { ...state, templates: [...others, template].slice(-MAX_TEMPLATES) }
}

export const applyTemplate = (
	state: WorkbenchState,
	id: string,
	exists: (scriptId: string) => boolean,
	newId: () => string,
): WorkbenchState => {
	const template = state.templates.find((item) => item.id === id)
	if (!template) return state
	return {
		...state,
		chartType: template.chartType,
		volume: template.volume,
		scale: template.scale,
		indicators: template.indicators
			.filter((item) => exists(item.scriptId))
			.map((item) => ({ ...item, id: newId(), locked: false })),
	}
}

export const removeTemplate = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	templates: state.templates.filter((item) => item.id !== id),
})
