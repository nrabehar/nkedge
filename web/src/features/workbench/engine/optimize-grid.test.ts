import type { ParamDefinition } from '@nkedge/script'
import { describe, expect, it } from 'vitest'

import { axisOf, axisValues, buildGrid, gridCount, isOptimizable } from './optimize-grid'

const definition = (change: Partial<ParamDefinition>): ParamDefinition => ({
	name: 'length',
	label: 'Length',
	kind: 'int',
	defaultValue: 20,
	...change,
})

describe('optimization axes', () => {
	it('only offers numbers, booleans and real choices', () => {
		expect(isOptimizable(definition({}))).toBe(true)
		expect(isOptimizable(definition({ kind: 'bool', defaultValue: true }))).toBe(true)
		expect(isOptimizable(definition({ kind: 'choice', options: ['a', 'b'] }))).toBe(true)
		expect(isOptimizable(definition({ kind: 'choice', options: ['a'] }))).toBe(false)
		expect(isOptimizable(definition({ kind: 'color', defaultValue: 0 }))).toBe(false)
		expect(isOptimizable(definition({ kind: 'source', defaultValue: 'close' }))).toBe(false)
	})

	it('starts around the current value and respects the bounds', () => {
		const axis = axisOf(definition({ min: 5, max: 25 }), 20)
		expect(axis).toMatchObject({ kind: 'int', enabled: false, from: 10, to: 25 })
		expect(axisValues(axis!)).toEqual([10, 14, 18, 22])
		expect(axisOf(definition({ min: 15 }), 10)).toMatchObject({ from: 15, to: 15 })
	})

	it('spreads a number that is zero', () => {
		const axis = axisOf(definition({ kind: 'number', step: 0.5, defaultValue: 0 }), 0)
		expect(axis).toMatchObject({ from: -1, to: 1 })
	})

	it('walks a decimal range without float noise', () => {
		const axis = axisOf(definition({ kind: 'number', defaultValue: 0.1, step: 0.1 }), undefined)
		expect(axis).toBeDefined()
		expect(axisValues({ ...axis!, from: 0.1, to: 0.5, step: 0.1 })).toEqual([
			0.1, 0.2, 0.3, 0.4, 0.5,
		])
	})

	it('has no value for a broken range', () => {
		const axis = axisOf(definition({}), 20)!
		expect(axisValues({ ...axis, from: 10, to: 5 })).toEqual([])
		expect(axisValues({ ...axis, step: 0 })).toEqual([])
		expect(axisValues({ ...axis, from: Number.NaN })).toEqual([])
	})

	it('lists booleans and chosen options', () => {
		const flag = axisOf(definition({ kind: 'bool', defaultValue: false }), false)!
		expect(axisValues(flag)).toEqual([true, false])
		const choice = axisOf(definition({ kind: 'choice', options: ['a', 'b', 'c'] }), 'a')!
		expect(axisValues({ ...choice, chosen: ['a', 'c'] })).toEqual(['a', 'c'])
	})

	it('builds a grid from the enabled axes only', () => {
		const length = { ...axisOf(definition({}), 20)!, enabled: true, from: 10, to: 20, step: 5 }
		const other = axisOf(
			definition({ name: 'other', kind: 'bool', defaultValue: false }),
			false,
		)!
		expect(buildGrid([length, other])).toEqual({ length: [10, 15, 20] })
		expect(gridCount([length, other])).toBe(3)
		expect(gridCount([length, { ...other, enabled: true }])).toBe(6)
		expect(gridCount([other])).toBe(1)
	})
})
