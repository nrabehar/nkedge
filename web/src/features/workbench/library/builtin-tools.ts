import { catalog } from './catalog'
import type { BuiltinTool, ToolGroup } from './tool-types'

export type { BuiltinTool, ToolGroup }

export type ToolbarButton = {
	id: 'lines' | 'fib' | 'patterns' | 'forecast' | 'shapes' | 'text'
	sections: readonly ToolGroup[]
}

export const TOOLBAR_BUTTONS: readonly ToolbarButton[] = [
	{ id: 'lines', sections: ['lines', 'channels', 'pitchforks'] },
	{ id: 'fib', sections: ['fib', 'gann'] },
	{ id: 'patterns', sections: ['patterns', 'waves', 'cycles'] },
	{ id: 'forecast', sections: ['positions', 'measures'] },
	{ id: 'shapes', sections: ['shapes'] },
	{ id: 'text', sections: ['notes'] },
]

export const toolLabel = (names: Record<string, string>, id: string, fallback: string): string =>
	names[id.replace('builtin:tool:', '')] ?? fallback

export const findBuiltinTool = (id: string): BuiltinTool | undefined =>
	catalog().tools.find((item) => item.id === id)

export const builtinTools = (): readonly BuiltinTool[] => catalog().tools
