import { catalog } from './catalog'
import type { BuiltinTool, ToolGroup } from './tool-types'

export type { BuiltinTool, ToolGroup }

export type ToolbarButton = {
	id: string
	sections: readonly ToolGroup[]
}

const DEFAULT_LAYOUT: readonly ToolbarButton[] = [
	{ id: 'lines', sections: ['lines', 'channels', 'pitchforks'] },
	{ id: 'fib', sections: ['fib', 'gann'] },
	{ id: 'patterns', sections: ['patterns', 'waves', 'cycles'] },
	{ id: 'forecast', sections: ['positions', 'measures'] },
	{ id: 'shapes', sections: ['shapes'] },
	{ id: 'text', sections: ['notes'] },
]

export const toolbarButtons = (): readonly ToolbarButton[] => {
	const present = new Set(catalog().tools.map((tool) => tool.group))
	const known = new Set(DEFAULT_LAYOUT.flatMap((button) => button.sections))
	const ordered = catalog().categories.map((category) => category.slug)
	const extra = [...present]
		.filter((group) => !known.has(group))
		.toSorted((a, b) => ordered.indexOf(a) - ordered.indexOf(b))
	return [
		...DEFAULT_LAYOUT.flatMap((button) => {
			const sections = button.sections.filter((section) => present.has(section))
			return sections.length === 0 ? [] : [{ id: button.id, sections }]
		}),
		...extra.map((group) => ({ id: group, sections: [group] })),
	]
}

export const toolLabel = (names: Record<string, string>, id: string, fallback: string): string =>
	names[id.replace('builtin:tool:', '')] ?? fallback

export const findBuiltinTool = (id: string): BuiltinTool | undefined =>
	catalog().tools.find((item) => item.id === id)

export const builtinTools = (): readonly BuiltinTool[] => catalog().tools
