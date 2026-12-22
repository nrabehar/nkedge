import { useSyncExternalStore } from 'react'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import type { LibraryEntry } from '../api/library-api'
import { isToolGroup, isToolIcon } from './tool-types'
import type { BuiltinScript, BuiltinTool } from './tool-types'

export type Catalog = { tools: readonly BuiltinTool[]; scripts: readonly BuiltinScript[] }

let current: Catalog = { tools: BUNDLED_TOOLS, scripts: BUNDLED_SCRIPTS }
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export const catalog = (): Catalog => current

export const useCatalog = (): Catalog => useSyncExternalStore(subscribe, catalog, catalog)

export const catalogFrom = (entries: readonly LibraryEntry[]): Catalog => {
	const tools = entries.flatMap((entry): BuiltinTool[] => {
		const icon = entry.icon ?? undefined
		if (entry.kind !== 'tool' || !isToolGroup(entry.category) || !isToolIcon(icon)) return []
		return [
			{
				id: `builtin:tool:${entry.slug}`,
				name: entry.name,
				group: entry.category,
				icon,
				source: `${entry.source}\n`,
				seed: entry.seed ?? undefined,
			},
		]
	})
	const scripts = entries.flatMap((entry): BuiltinScript[] =>
		entry.kind === 'indicator' || entry.kind === 'strategy'
			? [
					{
						id: `builtin:${entry.slug}`,
						name: entry.name,
						category: entry.category,
						source: `${entry.source}\n`,
					},
				]
			: [],
	)
	return { tools, scripts }
}

const sameCatalog = (a: Catalog, b: Catalog): boolean =>
	a.tools.length === b.tools.length &&
	a.scripts.length === b.scripts.length &&
	a.tools.every(
		(tool, index) => tool.id === b.tools[index]?.id && tool.source === b.tools[index]?.source,
	) &&
	a.scripts.every(
		(script, index) =>
			script.id === b.scripts[index]?.id && script.source === b.scripts[index]?.source,
	)

export const setCatalog = (entries: readonly LibraryEntry[]): void => {
	const next = catalogFrom(entries)
	if (next.tools.length === 0 && next.scripts.length === 0) return
	if (sameCatalog(current, next)) return
	current = next
	for (const listener of listeners) listener()
}
