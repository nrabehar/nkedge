import { describe, expect, it } from 'vitest'

import { lineOf, slugify } from './download'

describe('download helpers', () => {
	it('builds safe file names', () => {
		expect(slugify('Moyenne Mobile (Été)')).toBe('moyenne-mobile-ete')
		expect(slugify('***')).toBe('script')
	})

	it('counts lines from an offset', () => {
		const text = 'a\nbb\nccc'
		expect(lineOf(text, 0)).toBe(1)
		expect(lineOf(text, 3)).toBe(2)
		expect(lineOf(text, 6)).toBe(3)
		expect(lineOf(text, 999)).toBe(3)
	})
})
