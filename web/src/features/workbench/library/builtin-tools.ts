import { metaOf, seedOf, sourcesOf } from './nks-source'
import { isToolIcon } from './tool-types'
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

const GROUP_ORDER: readonly ToolGroup[] = [
	'lines',
	'channels',
	'pitchforks',
	'fib',
	'gann',
	'patterns',
	'waves',
	'cycles',
	'shapes',
	'positions',
	'measures',
	'notes',
]

const TITLE = /^\s*tool\s+"((?:[^"\\]|\\.)*)"/m

const files = import.meta.glob<string>('./nks/tools/*/*.nks', {
	query: '?raw',
	import: 'default',
	eager: true,
})

const isGroup = (value: string): value is ToolGroup => GROUP_ORDER.some((group) => group === value)

export const BUILTIN_TOOLS: readonly BuiltinTool[] = sourcesOf(files)
	.flatMap((file): BuiltinTool[] => {
		const meta = metaOf(file.source)
		const icon = meta['icon']
		if (!isGroup(file.folder) || !isToolIcon(icon)) return []
		return [
			{
				id: `builtin:tool:${file.id}`,
				name: TITLE.exec(file.source)?.[1] ?? file.id,
				group: file.folder,
				icon,
				source: file.source,
				seed: seedOf(meta['seed']),
			},
		]
	})
	.toSorted((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group))

export const toolLabel = (names: Record<string, string>, id: string, fallback: string): string =>
	names[id.replace('builtin:tool:', '')] ?? fallback

export const findBuiltinTool = (id: string): BuiltinTool | undefined =>
	BUILTIN_TOOLS.find((item) => item.id === id)
