export type SourceFile = { id: string; folder: string; source: string }

const NAME = /^(?:\d+-)?(.+)\.nks$/
const META = /^\/\/ @(\w+) (.+)$/gm

export const sourcesOf = (files: Readonly<Record<string, string>>): SourceFile[] =>
	Object.entries(files)
		.toSorted(([a], [b]) => a.localeCompare(b))
		.flatMap(([path, source]) => {
			const parts = path.split('/')
			const match = NAME.exec(parts.at(-1) ?? '')
			const id = match?.[1]
			const folder = parts.at(-2)
			return id && folder ? [{ id, folder, source }] : []
		})

export const metaOf = (source: string): Record<string, string> =>
	Object.fromEntries([...source.matchAll(META)].map((match) => [match[1] ?? '', match[2] ?? '']))

export const seedOf = (
	value: string | undefined,
): Record<string, { bars: number; price: number }> | undefined => {
	if (!value) return undefined
	const entries = value.split(' ').flatMap((token) => {
		const [name, pair] = token.split('=')
		const [bars, price] = (pair ?? '').split(',').map(Number)
		return name && bars !== undefined && price !== undefined && !Number.isNaN(bars + price)
			? [[name, { bars, price }] as const]
			: []
	})
	return entries.length === 0 ? undefined : Object.fromEntries(entries)
}
