import { describe, expect, it } from 'vitest'

import { phrasesOf, phrasesValid } from './phrases'

describe('phrases', () => {
	it('reads one phrase per line, without blanks or repeats', () => {
		expect(phrasesOf(' rate hike \n\ntighter\nrate hike\n')).toEqual(['rate hike', 'tighter'])
	})

	it('needs at least one phrase of a sensible length', () => {
		expect(phrasesValid(['tighter'])).toBe(true)
		expect(phrasesValid([])).toBe(false)
		expect(phrasesValid(['x'])).toBe(false)
	})
})
