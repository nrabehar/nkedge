import { describe, expect, it } from 'vitest'

import { cleanLabels, isSlug, parseSeed, seedText, slugify } from './library-forms'

describe('library forms', () => {
	it('turns a name into a slug', () => {
		expect(slugify('  Éléments de Fibonacci! ')).toBe('elements-de-fibonacci')
		expect(isSlug(slugify('Gann & Co'))).toBe(true)
		expect(isSlug('Not A Slug')).toBe(false)
	})

	it('drops empty labels', () => {
		expect(cleanLabels({ en: ' Lines ', fr: '  ' })).toEqual({ en: 'Lines' })
	})

	it('reads a seed written as json', () => {
		const seed = { target: { bars: 0.16, price: 0.12 } }
		expect(parseSeed(seedText(seed))).toEqual(seed)
		expect(parseSeed('')).toBeNull()
		expect(parseSeed('{"a": 1}')).toBeUndefined()
		expect(parseSeed('nope')).toBeUndefined()
	})
})
