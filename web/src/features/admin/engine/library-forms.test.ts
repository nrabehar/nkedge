import { describe, expect, it } from 'vitest'

import { isSlug, seedFor, slugify, withOffset } from './library-forms'

describe('library forms', () => {
	it('turns a name into a slug', () => {
		expect(slugify('  Éléments de Fibonacci! ')).toBe('elements-de-fibonacci')
		expect(isSlug(slugify('Gann & Co'))).toBe(true)
		expect(isSlug('Not A Slug')).toBe(false)
	})

	it('keeps only non-zero offsets of placed anchors', () => {
		const offset = { bars: 0.16, price: 0.12 }
		const seed = withOffset({}, 'target', offset)
		expect(seed).toEqual({ target: offset })
		expect(withOffset(seed, 'target', { bars: 0, price: 0 })).toEqual({})
		expect(seedFor(seed, ['entry', 'target'])).toEqual(seed)
		expect(seedFor(seed, ['entry', 'stop'])).toBeNull()
		expect(seedFor(seed, ['target', 'stop'])).toBeNull()
	})
})
