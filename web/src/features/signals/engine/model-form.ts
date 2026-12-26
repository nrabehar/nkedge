import type { Model, ModelParams, ParamValue, StrategyParam } from '../api/signals-api'

export const MODEL_RESOLUTIONS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4'] as const

const NUMBER_KINDS = new Set(['int', 'number', 'percent'])

export type ParamField = {
	name: string
	label: string
	kind: 'number' | 'bool' | 'text'
	integer: boolean
	defaultValue: ParamValue
}

const isPrimitive = (value: unknown): value is ParamValue =>
	value === null || ['number', 'boolean', 'string'].includes(typeof value)

const fieldKind = (param: StrategyParam): ParamField['kind'] => {
	if (NUMBER_KINDS.has(param.kind)) return 'number'
	if (param.kind === 'bool') return 'bool'
	return 'text'
}

export const paramFields = (params: readonly StrategyParam[]): ParamField[] =>
	params.flatMap((param) =>
		isPrimitive(param.defaultValue)
			? [
					{
						name: param.name,
						label: param.label || param.name,
						kind: fieldKind(param),
						integer: param.kind === 'int',
						defaultValue: param.defaultValue,
					},
				]
			: [],
	)

export const defaultParams = (params: readonly StrategyParam[]): ModelParams =>
	Object.fromEntries(paramFields(params).map((field) => [field.name, field.defaultValue]))

export const modelParams = (params: readonly StrategyParam[], model: Model): ModelParams => ({
	...defaultParams(params),
	...model.params,
})

export const toggleResolution = (selected: readonly string[], code: string): string[] =>
	MODEL_RESOLUTIONS.filter((item) =>
		item === code ? !selected.includes(item) : selected.includes(item),
	)
