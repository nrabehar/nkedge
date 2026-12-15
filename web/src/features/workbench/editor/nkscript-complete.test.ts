import { describe, expect, it } from 'vitest'

import { declaredNames } from './nkscript-complete'

describe('declaredNames', () => {
	it('lists params, lets and functions without duplicates', () => {
		const text =
			'param length: int = 5\nlet mut total = 0\nlet fast = sma(close, length)\nfn twice(x: number) -> number { x * 2 }\nlet fast = 1'
		expect(declaredNames(text).toSorted()).toEqual(['fast', 'length', 'total', 'twice'])
	})
})
