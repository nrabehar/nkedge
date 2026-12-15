import { BUILTIN_SCRIPTS, findBuiltin } from './builtin-scripts'
import type { BuiltinScript } from './builtin-scripts'

export type UserScriptRecord = { id: string; name: string; source: string }

export type ScriptEntry = { id: string; name: string; source: string; builtin: boolean }

export const NEW_SCRIPT_SOURCE = `indicator "My indicator" { overlay: true, short: "MY" }

param length: int = 20 { min: 1, max: 500 }
param src: source = close

let average = sma(src, length)

show average as "Average" { color: #2962FF, width: 2 }
`

const HEADER = /^(\s*(?:indicator|strategy|library|tool)\s+)"((?:[^"\\]|\\.)*)"/m

export const titleOf = (source: string): string | undefined => HEADER.exec(source)?.[2]

export const retitle = (source: string, suffix: string): string =>
	source.replace(HEADER, (_match, lead: string, title: string) => `${lead}"${title}${suffix}"`)

export const findScript = (
	scripts: readonly UserScriptRecord[],
	id: string,
): ScriptEntry | undefined => {
	const builtin = findBuiltin(id)
	if (builtin) return { id, name: builtin.name, source: builtin.source, builtin: true }
	const own = scripts.find((item) => item.id === id)
	return own ? { ...own, builtin: false } : undefined
}

export const groupBuiltins = (
	filter: string,
): { category: BuiltinScript['category']; scripts: BuiltinScript[] }[] => {
	const needle = filter.trim().toLowerCase()
	const order: BuiltinScript['category'][] = ['trend', 'momentum', 'volatility', 'volume']
	return order
		.map((category) => ({
			category,
			scripts: BUILTIN_SCRIPTS.filter(
				(item) =>
					item.category === category &&
					(item.name.toLowerCase().includes(needle) || item.id.endsWith(`:${needle}`)),
			),
		}))
		.filter((group) => group.scripts.length > 0)
}
