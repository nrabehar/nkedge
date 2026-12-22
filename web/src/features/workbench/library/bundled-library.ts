import { metaOf, seedOf, sourcesOf } from './nks-source'
import { isToolGroup, isToolIcon } from './tool-types'
import type { BuiltinScript, BuiltinTool } from './tool-types'

const TOOL_TITLE = /^\s*tool\s+"((?:[^"\\]|\\.)*)"/m
const SCRIPT_TITLE = /^\s*(?:indicator|strategy|library)(?:\s+|\s*\(\s*)"((?:[^"\\]|\\.)*)"/m

const toolFiles = import.meta.glob<string>('./nks/tools/*/*.nks', {
	query: '?raw',
	import: 'default',
	eager: true,
})

const scriptFiles = import.meta.glob<string>('./nks/indicators/*/*.nks', {
	query: '?raw',
	import: 'default',
	eager: true,
})

export const BUNDLED_TOOLS: readonly BuiltinTool[] = sourcesOf(toolFiles).flatMap(
	(file): BuiltinTool[] => {
		const meta = metaOf(file.source)
		const icon = meta['icon']
		if (!isToolGroup(file.folder) || !isToolIcon(icon)) return []
		return [
			{
				id: `builtin:tool:${file.id}`,
				name: TOOL_TITLE.exec(file.source)?.[1] ?? file.id,
				group: file.folder,
				icon,
				source: file.source,
				seed: seedOf(meta['seed']),
			},
		]
	},
)

export const BUNDLED_SCRIPTS: readonly BuiltinScript[] = sourcesOf(scriptFiles).map((file) => ({
	id: `builtin:${file.id}`,
	name: SCRIPT_TITLE.exec(file.source)?.[1] ?? file.id,
	category: file.folder,
	source: file.source,
}))
