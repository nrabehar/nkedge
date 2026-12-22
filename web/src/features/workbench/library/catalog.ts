import { useSyncExternalStore } from 'react'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import type { LibraryCatalogPayload } from '../api/library-api'
import { isToolGroup, isToolIcon } from './tool-types'
import type { BuiltinScript, BuiltinTool } from './tool-types'

export type CatalogCategory = {
	scriptKind: string
	slug: string
	name: string
	labels: Readonly<Record<string, string>>
}

export type Catalog = {
	tools: readonly BuiltinTool[]
	scripts: readonly BuiltinScript[]
	categories: readonly CatalogCategory[]
}

let current: Catalog = { tools: BUNDLED_TOOLS, scripts: BUNDLED_SCRIPTS, categories: [] }
const listeners = new Set<() => void>()

const subscribe = (listener: () => void): (() => void) => {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export const catalog = (): Catalog => current

export const useCatalog = (): Catalog => useSyncExternalStore(subscribe, catalog, catalog)

export const catalogFrom = (payload: LibraryCatalogPayload): Catalog => {
	const kinds = new Map(payload.families.map((family) => [family.slug, family.scriptKind]))
	const tools = payload.entries.flatMap((entry): BuiltinTool[] => {
		const icon = entry.icon ?? undefined
		if (
			kinds.get(entry.family) !== 'tool' ||
			!isToolGroup(entry.category) ||
			!isToolIcon(icon)
		) {
			return []
		}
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
	const scripts = payload.entries.flatMap((entry): BuiltinScript[] => {
		const kind = kinds.get(entry.family)
		return kind === 'indicator' || kind === 'strategy'
			? [
					{
						id: `builtin:${entry.slug}`,
						name: entry.name,
						category: entry.category,
						source: `${entry.source}\n`,
					},
				]
			: []
	})
	const categories = payload.categories.flatMap((category): CatalogCategory[] => {
		const scriptKind = kinds.get(category.family)
		return scriptKind === undefined
			? []
			: [{ scriptKind, slug: category.slug, name: category.name, labels: category.labels }]
	})
	return { tools, scripts, categories }
}

const sameList = <Item extends { id: string; source: string }>(
	a: readonly Item[],
	b: readonly Item[],
): boolean =>
	a.length === b.length &&
	a.every((item, index) => item.id === b[index]?.id && item.source === b[index]?.source)

const sameCategories = (a: readonly CatalogCategory[], b: readonly CatalogCategory[]): boolean =>
	JSON.stringify(a) === JSON.stringify(b)

export const setCatalog = (payload: LibraryCatalogPayload): void => {
	const next = catalogFrom(payload)
	if (next.tools.length === 0 && next.scripts.length === 0) return
	if (
		sameList(current.tools, next.tools) &&
		sameList(current.scripts, next.scripts) &&
		sameCategories(current.categories, next.categories)
	) {
		return
	}
	current = next
	for (const listener of listeners) listener()
}
