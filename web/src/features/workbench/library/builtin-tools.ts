import { catalog } from './catalog'
import type { BuiltinTool, ToolGroup } from './tool-types'

export type { BuiltinTool, ToolGroup }

export type ToolbarButton = {
	id: string
	sections: readonly ToolGroup[]
}

export const toolbarButtons = (): readonly ToolbarButton[] => {
	const present = new Set(catalog().tools.map((tool) => tool.group))
	const buttons = new Map<string, ToolGroup[]>()
	for (const category of catalog().categories) {
		if (category.scriptKind !== 'tool' || !present.has(category.slug)) continue
		const id = category.toolbar ?? category.slug
		buttons.set(id, [...(buttons.get(id) ?? []), category.slug])
	}
	for (const group of present) {
		if (!catalog().categories.some((category) => category.slug === group))
			buttons.set(group, [group])
	}
	return [...buttons]
		.map(([id, sections]) => ({ id, sections }))
		.toSorted((a, b) => a.id.localeCompare(b.id))
}

export const findBuiltinTool = (id: string): BuiltinTool | undefined =>
	catalog().tools.find((item) => item.id === id)

export const builtinTools = (): readonly BuiltinTool[] => catalog().tools
