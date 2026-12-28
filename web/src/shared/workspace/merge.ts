export type Preference = 'local' | 'remote'

export type MergeInput = {
	base: unknown
	local: unknown
	remote: unknown
	prefer: Preference
}

type Plain = Record<string, unknown>
type Keyed = { id: string }

const isPlain = (value: unknown): value is Plain =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

const isKeyedList = (value: unknown): value is Keyed[] =>
	Array.isArray(value) &&
	value.every((item) => isPlain(item) && typeof item.id === 'string') &&
	new Set(value.map((item: Keyed) => item.id)).size === value.length

const isSimpleList = (value: unknown): value is (string | number)[] =>
	Array.isArray(value) &&
	value.every((item) => typeof item === 'string' || typeof item === 'number') &&
	new Set(value).size === value.length

const definedKeys = (value: Plain) => Object.keys(value).filter((key) => value[key] !== undefined)

export const sameValue = (a: unknown, b: unknown): boolean => {
	if (Object.is(a, b)) return true
	if (Array.isArray(a) && Array.isArray(b)) {
		return a.length === b.length && a.every((item, index) => sameValue(item, b[index]))
	}
	if (!isPlain(a) || !isPlain(b)) return false
	const keys = definedKeys(a)
	return (
		keys.length === definedKeys(b).length &&
		keys.every((key) => b[key] !== undefined && sameValue(a[key], b[key]))
	)
}

const mergeEntry = ({ base, local, remote, prefer }: MergeInput): unknown => {
	if (local === undefined) {
		return base !== undefined && sameValue(remote, base) ? undefined : remote
	}
	if (remote === undefined) {
		return base !== undefined && sameValue(local, base) ? undefined : local
	}
	return mergeValues({ base, local, remote, prefer })
}

const mergePlain = (base: Plain, local: Plain, remote: Plain, prefer: Preference): Plain => {
	const merged: Plain = {}
	for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
		const value = mergeEntry({
			base: base[key],
			local: local[key],
			remote: remote[key],
			prefer,
		})
		if (value !== undefined) merged[key] = value
	}
	return merged
}

const byId = (items: readonly Keyed[]): Plain =>
	Object.fromEntries(items.map((item) => [item.id, item]))

const orderOf = <Item>(
	base: readonly Item[] | undefined,
	local: readonly Item[],
	remote: readonly Item[],
	prefer: Preference,
): Item[] => {
	const known = (items: readonly Item[]) => items.filter((item) => base?.includes(item))
	const localMoved = base !== undefined && !sameValue(known(local), known(base))
	const first = localMoved || (base === undefined && prefer === 'local') ? local : remote
	const second = first === local ? remote : local
	return [...first, ...second.filter((item) => !first.includes(item))]
}

const mergeKeyed = (
	base: readonly Keyed[] | undefined,
	local: readonly Keyed[],
	remote: readonly Keyed[],
	prefer: Preference,
): unknown[] => {
	const merged = mergePlain(byId(base ?? []), byId(local), byId(remote), prefer)
	const ids = (items: readonly Keyed[]) => items.map((item) => item.id)
	return orderOf(base && ids(base), ids(local), ids(remote), prefer)
		.map((id) => merged[id])
		.filter((item) => item !== undefined)
}

const mergeSimple = (
	base: readonly (string | number)[] | undefined,
	local: readonly (string | number)[],
	remote: readonly (string | number)[],
	prefer: Preference,
): (string | number)[] =>
	orderOf(base, local, remote, prefer).filter((item) =>
		base?.includes(item) ? local.includes(item) && remote.includes(item) : true,
	)

export const mergeValues = ({ base, local, remote, prefer }: MergeInput): unknown => {
	if (sameValue(local, remote)) return local
	if (base !== undefined) {
		if (sameValue(local, base)) return remote
		if (sameValue(remote, base)) return local
	}
	if (isPlain(local) && isPlain(remote)) {
		return mergePlain(isPlain(base) ? base : {}, local, remote, prefer)
	}
	if (isSimpleList(local) && isSimpleList(remote)) {
		return mergeSimple(isSimpleList(base) ? base : undefined, local, remote, prefer)
	}
	if (isKeyedList(local) && isKeyedList(remote)) {
		return mergeKeyed(isKeyedList(base) ? base : undefined, local, remote, prefer)
	}
	return prefer === 'local' ? local : remote
}
