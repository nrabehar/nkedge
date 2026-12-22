import { sourcesOf } from './nks-source'

export type BuiltinScript = {
	id: string
	name: string
	category: Category
	source: string
}

const CATEGORIES = [
	'trend',
	'momentum',
	'volatility',
	'volume',
	'levels',
	'statistics',
	'structure',
	'cycles',
	'timeframe',
	'strategy',
] as const

type Category = (typeof CATEGORIES)[number]

const TITLE = /^\s*(?:indicator|strategy|library)(?:\s+|\s*\(\s*)"((?:[^"\\]|\\.)*)"/m

const files = import.meta.glob<string>('./nks/indicators/*/*.nks', {
	query: '?raw',
	import: 'default',
	eager: true,
})

const isCategory = (value: string): value is Category =>
	CATEGORIES.some((category) => category === value)

export const BUILTIN_SCRIPTS: readonly BuiltinScript[] = sourcesOf(files).flatMap(
	(file): BuiltinScript[] =>
		isCategory(file.folder)
			? [
					{
						id: `builtin:${file.id}`,
						name: TITLE.exec(file.source)?.[1] ?? file.id,
						category: file.folder,
						source: file.source,
					},
				]
			: [],
)

export const findBuiltin = (id: string): BuiltinScript | undefined =>
	BUILTIN_SCRIPTS.find((item) => item.id === id)
