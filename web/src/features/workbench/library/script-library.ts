import { builtinScripts, findBuiltin } from './builtin-scripts'
import { catalog } from './catalog'
import type { BuiltinScript } from './builtin-scripts'
import { findBuiltinTool } from './builtin-tools'

export type UserScriptRecord = { id: string; name: string; source: string }

export type ScriptEntry = { id: string; name: string; source: string; builtin: boolean }

export const NEW_SCRIPT_SOURCE = `indicator("My indicator", overlay=True, short="MY")

length: int = input(20, min=1, max=500)
src: source = input(close)

average = sma(src, length)

show average as "Average", color=#2962FF, width=2
`

export const NEW_TOOL_SOURCE = `tool "My tool" { overlay: true }

param stroke: color = #F7A600 { label: "Color" }
param thickness: int = 2 { label: "Width", min: 1, max: 8 }

anchor a
anchor b

draw line a to b as "My tool" { color: stroke, width: thickness, extend: right }
`

const HEADER = /^(\s*(?:indicator|strategy|library|tool)(?:\s+|\s*\(\s*))"((?:[^"\\]|\\.)*)"/m

export const titleOf = (source: string): string | undefined => HEADER.exec(source)?.[2]

export const retitle = (source: string, suffix: string): string =>
	source.replace(HEADER, (_match, lead: string, title: string) => `${lead}"${title}${suffix}"`)

export const findScript = (
	scripts: readonly UserScriptRecord[],
	id: string,
): ScriptEntry | undefined => {
	const builtin = findBuiltin(id)
	if (builtin) return { id, name: builtin.name, source: builtin.source, builtin: true }
	const tool = findBuiltinTool(id)
	if (tool) return { id, name: tool.name, source: tool.source, builtin: true }
	const own = scripts.find((item) => item.id === id)
	return own ? { ...own, builtin: false } : undefined
}

const CATEGORY_ORDER = ['trend', 'momentum', 'volatility', 'volume', 'timeframe', 'strategy']

const rankOf = (category: string): number => {
	const known = catalog().categories.findIndex((item) => item.slug === category)
	if (known !== -1) return known
	const index = CATEGORY_ORDER.indexOf(category)
	return (catalog().categories.length || CATEGORY_ORDER.length) + (index === -1 ? 1000 : index)
}

export const humanize = (slug: string): string =>
	slug.replace(/[-_]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())

export const categoryLabel = (
	fallbacks: Readonly<Record<string, string>>,
	category: string,
	language: string,
	scriptKinds: readonly string[],
): string => {
	const stored = catalog().categories.find(
		(item) => item.slug === category && scriptKinds.includes(item.scriptKind),
	)
	return stored?.labels[language] ?? fallbacks[category] ?? stored?.name ?? humanize(category)
}

export const groupBuiltins = (filter: string): { category: string; scripts: BuiltinScript[] }[] => {
	const needle = filter.trim().toLowerCase()
	const categories = [...new Set(builtinScripts().map((item) => item.category))].toSorted(
		(a, b) => rankOf(a) - rankOf(b) || a.localeCompare(b),
	)
	return categories
		.map((category) => ({
			category,
			scripts: builtinScripts().filter(
				(item) =>
					item.category === category &&
					(item.name.toLowerCase().includes(needle) || item.id.endsWith(`:${needle}`)),
			),
		}))
		.filter((group) => group.scripts.length > 0)
}
