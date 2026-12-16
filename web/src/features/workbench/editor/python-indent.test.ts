import { describe, expect, it } from 'vitest'

import { continuationAfterColon } from './python-indent'

describe('continuationAfterColon', () => {
	it('indents one level after a colon', () => {
		expect(continuationAfterColon('def f(x):')).toBe('\n    ')
		expect(continuationAfterColon('    if close > open:  ')).toBe('\n        ')
	})

	it('leaves other lines to the default behaviour', () => {
		expect(continuationAfterColon('x = 1')).toBeUndefined()
		expect(continuationAfterColon('')).toBeUndefined()
	})
})
