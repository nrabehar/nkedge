import { useSyncExternalStore } from 'react'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import type { LibraryCatalogPayload } from '../api/library-api'
import { isToolIcon } from './tool-types'
import type { BuiltinScript, BuiltinTool } from './tool-types'

export type CatalogCategory = {
	scriptKind: string
	slug: string
	name: string
	toolbar: string | null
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

const SCRIPT_KINDS = ['indicator', 'strategy'] as const
type ScriptKind = (typeof SCRIPT_KINDS)[number]

const STRATEGY = /^\s*strategy\b/m

const BUNDLED_BY_KIND: Record<ScriptKind, readonly BuiltinScript[]> = {
	indicator: BUNDLED_SCRIPTS.filter((script) => !STRATEGY.test(script.source)),
	strategy: BUNDLED_SCRIPTS.filter((script) => STRATEGY.test(script.source)),
}

const orBundled = <Item>(served: readonly Item[], bundled: readonly Item[]): readonly Item[] =>
	served.length > 0 ? served : bundled

export const catalogFrom = (payload: LibraryCatalogPayload): Catalog => {
	const kinds = new Map(payload.families.map((family) => [family.slug, family.scriptKind]))
	const tools = payload.entries.flatMap((entry): BuiltinTool[] => {
		const icon = entry.icon ?? undefined
		if (kinds.get(entry.family) !== 'tool' || !isToolIcon(icon)) return []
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
	const scriptsOf = (kind: ScriptKind): BuiltinScript[] =>
		payload.entries
			.filter((entry) => kinds.get(entry.family) === kind)
			.map((entry) => ({
				id: `builtin:${entry.slug}`,
				name: entry.name,
				category: entry.category,
				source: `${entry.source}\n`,
			}))
	const categories = payload.categories.flatMap((category): CatalogCategory[] => {
		const scriptKind = kinds.get(category.family)
		return scriptKind === undefined
			? []
			: [
					{
						scriptKind,
						slug: category.slug,
						name: category.name,
						toolbar: category.toolbar,
					},
				]
	})
	return {
		tools: orBundled(tools, BUNDLED_TOOLS),
		scripts: SCRIPT_KINDS.flatMap((kind) => orBundled(scriptsOf(kind), BUNDLED_BY_KIND[kind])),
		categories,
	}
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
	if (payload.entries.length === 0) return
	const next = catalogFrom(payload)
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
