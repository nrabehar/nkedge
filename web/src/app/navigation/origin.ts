export type Entry = { key: string; index: number; path: string; menu: boolean }
export type Origin = { title: string; index: number }
export type Origins = Readonly<Record<string, Origin | null>>

const ROOTS: ReadonlySet<string> = new Set(['/', '/admin'])

const clean = (path: string): string => path.replace(/\/+$/, '') || '/'

const contains = (parent: string, child: string): boolean =>
	!ROOTS.has(parent) && child.startsWith(`${parent}/`)

const sameBranch = (a: string, b: string): boolean => contains(a, b) || contains(b, a)

export const recordVisit = (origins: Origins, from: Entry, to: Entry, title: string): Origins => {
	if (to.key in origins) return origins
	const fromPath = clean(from.path)
	const toPath = clean(to.path)
	const inherited = origins[from.key] ?? null
	if (fromPath === toPath) return { ...origins, [to.key]: inherited }
	if (to.menu || to.index <= from.index || sameBranch(fromPath, toPath)) {
		return { ...origins, [to.key]: null }
	}
	return { ...origins, [to.key]: { title, index: from.index } }
}
