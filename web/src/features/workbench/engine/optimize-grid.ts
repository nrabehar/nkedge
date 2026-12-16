import type { ParamDefinition, Value } from '@nkedge/script'

export type Axis = {
	name: string
	label: string
	kind: 'int' | 'number' | 'choice' | 'bool'
	enabled: boolean
	from: number
	to: number
	step: number
	options: readonly string[]
	chosen: readonly string[]
}

const MAX_VALUES = 200

const round = (value: number): number => Number(value.toFixed(8))

const isNumeric = (kind: ParamDefinition['kind']): kind is 'int' | 'number' =>
	kind === 'int' || kind === 'number'

export const isOptimizable = (definition: ParamDefinition): boolean =>
	isNumeric(definition.kind) ||
	definition.kind === 'bool' ||
	(definition.kind === 'choice' && (definition.options?.length ?? 0) > 1)

const spread = (definition: ParamDefinition, value: number) => {
	const integer = definition.kind === 'int'
	const base = definition.step ?? (integer ? 1 : 0.1)
	let from = value * 0.5
	let to = value * 1.5
	if (value === 0) {
		from = -base * 2
		to = base * 2
	}
	if (definition.min !== undefined) from = Math.max(from, definition.min)
	if (definition.max !== undefined) to = Math.min(to, definition.max)
	if (integer) {
		from = Math.round(from)
		to = Math.round(to)
	}
	if (to < from) to = from
	const raw = (to - from) / 4
	const step = integer ? Math.max(1, Math.round(raw)) : Math.max(base, round(raw))
	return { from: round(from), to: round(to), step: round(step) }
}

export const axisOf = (
	definition: ParamDefinition,
	current: Value | undefined,
): Axis | undefined => {
	if (!isOptimizable(definition)) return undefined
	const value = current ?? definition.defaultValue
	const common = {
		name: definition.name,
		label: definition.label,
		enabled: false,
		from: 0,
		to: 0,
		step: 1,
		options: definition.options ?? [],
		chosen: typeof value === 'string' ? [value] : [],
	}
	if (definition.kind === 'bool') return { ...common, kind: 'bool' }
	if (definition.kind === 'choice') {
		return { ...common, kind: 'choice', chosen: definition.options ?? [] }
	}
	const kind = definition.kind === 'int' ? 'int' : 'number'
	return { ...common, kind, ...spread(definition, typeof value === 'number' ? value : 0) }
}

export const axisValues = (axis: Axis): Value[] => {
	if (axis.kind === 'bool') return [true, false]
	if (axis.kind === 'choice') return [...axis.chosen]
	if (!Number.isFinite(axis.from) || !Number.isFinite(axis.to) || !(axis.step > 0)) return []
	if (axis.to < axis.from) return []
	const values: number[] = []
	for (let index = 0; index < MAX_VALUES; index += 1) {
		const value = round(axis.from + index * axis.step)
		if (value > axis.to + 1e-9) break
		values.push(axis.kind === 'int' ? Math.round(value) : value)
	}
	return [...new Set(values)]
}

export const buildGrid = (axes: readonly Axis[]): Record<string, Value[]> =>
	Object.fromEntries(
		axes.filter((axis) => axis.enabled).map((axis) => [axis.name, axisValues(axis)]),
	)

export const gridCount = (axes: readonly Axis[]): number =>
	axes
		.filter((axis) => axis.enabled)
		.reduce((product, axis) => product * axisValues(axis).length, 1)
