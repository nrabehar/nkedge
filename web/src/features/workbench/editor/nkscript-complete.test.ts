import { describe, expect, it } from 'vitest'

import { declaredNames } from './nkscript-complete'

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
