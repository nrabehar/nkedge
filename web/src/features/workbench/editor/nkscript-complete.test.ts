import { describe, expect, it } from 'vitest'

import { annotationAhead, declaredNames, memberNames, propertyContext } from './nkscript-complete'

describe('declaredNames', () => {
	it('reads Python style declarations, tuples, functions and loops', () => {
		const text =
			'indicator("T")\nlength: int = input(5)\nfast = sma(close, length)\nlow, mid, up = bollinger(close, 20, 2.0)\ndef twice(x):\n    y = x * 2\n    return y\nshow fast, color=red'
		expect(declaredNames(text).toSorted()).toEqual([
			'fast',
			'length',
			'low',
			'mid',
			'twice',
			'up',
			'y',
		])
	})

	it('lists params, lets and functions without duplicates', () => {
		const text =
			'param length: int = 5\nlet mut total = 0\nlet fast = sma(close, length)\nfn twice(x: number) -> number { x * 2 }\nlet fast = 1'
		expect(declaredNames(text).toSorted()).toEqual(['fast', 'length', 'total', 'twice'])
	})
})

describe('contextual completion', () => {
	it('knows which statement a property list belongs to', () => {
		expect(propertyContext('draw note (a, b) { te')).toEqual({
			kind: 'name',
			scope: 'draw:note',
			prefix: 'te',
		})
		expect(propertyContext('enter long when x { stop: close, ')).toEqual({
			kind: 'name',
			scope: 'enter',
			prefix: '',
		})
		expect(propertyContext('draw box (a, b) to (c, d) { style: da')).toEqual({
			kind: 'value',
			scope: 'draw:box',
			property: 'style',
		})
		expect(propertyContext('param n: int = 3 { mi')).toMatchObject({ scope: 'param:int' })
		expect(propertyContext('let x = 1')).toBeUndefined()
		expect(propertyContext('draw note (a, b) { text: "x" } ')).toBeUndefined()
	})

	it('reads Python style keyword arguments', () => {
		expect(propertyContext('level 0, color=gray, style=')).toEqual({
			kind: 'value',
			scope: 'level',
			property: 'style',
		})
		expect(propertyContext('show fast, wi')).toEqual({
			kind: 'name',
			scope: 'show',
			prefix: 'wi',
		})
		expect(propertyContext('show fast')).toBeUndefined()
		expect(propertyContext('indicator("T", ov')).toEqual({
			kind: 'name',
			scope: 'header:indicator',
			prefix: 'ov',
		})
	})

	it('lists the fields and methods declared in the script', () => {
		const text = 'type P { x: number  y: number = 2 }\nfn P.grow(self) { self.x }'
		expect(memberNames(text).toSorted()).toEqual(['grow', 'prev', 'x', 'y'])
	})
})

describe('type annotations', () => {
	it('offers types after a name and a colon, in both styles', () => {
		expect(annotationAhead('sess: str')).toBe(true)
		expect(annotationAhead('param length: ')).toBe(true)
		expect(annotationAhead('fn f(a: number, b: ')).toBe(true)
		expect(annotationAhead('fn f(a) -> ')).toBe(true)
		expect(annotationAhead('show close')).toBe(false)
		expect(annotationAhead('x = foo(a, b')).toBe(false)
	})
})
