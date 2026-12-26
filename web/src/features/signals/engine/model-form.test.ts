import { describe, expect, it } from 'vitest'

import type { StrategyParam } from '../api/signals-api'
import { defaultParams, modelParams, paramFields, toggleResolution } from './model-form'
import { makeModel } from './test-fixtures'

const params: StrategyParam[] = [
	{ name: 'length', label: 'Length', kind: 'int', defaultValue: 14 },
	{ name: 'useFilter', label: 'Filter', kind: 'bool', defaultValue: true },
	{ name: 'mode', label: '', kind: 'choice', defaultValue: 'fast' },
	{ name: 'tint', label: 'Tint', kind: 'color', defaultValue: { r: 1, g: 2, b: 3 } },
]

describe('model form', () => {
	it('keeps only parameters that can be stored', () => {
		expect(paramFields(params).map((field) => [field.name, field.kind, field.label])).toEqual([
			['length', 'number', 'Length'],
			['useFilter', 'bool', 'Filter'],
			['mode', 'text', 'mode'],
		])
	})

	it('prefills defaults and overlays saved values', () => {
		expect(defaultParams(params)).toEqual({ length: 14, useFilter: true, mode: 'fast' })
		const model = makeModel({ params: { length: 20 } })
		expect(modelParams(params, model)).toEqual({ length: 20, useFilter: true, mode: 'fast' })
	})

	it('toggles resolutions in a stable order', () => {
		expect(toggleResolution(['H1'], 'M5')).toEqual(['M5', 'H1'])
		expect(toggleResolution(['M5', 'H1'], 'M5')).toEqual(['H1'])
	})
})
