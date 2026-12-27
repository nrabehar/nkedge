import { describe, expect, it } from 'vitest'

import { matchScore, rankCommands } from './rank-commands'

describe('matchScore', () => {
	it('matches letters in order, not necessarily adjacent', () => {
		expect(matchScore('Pause GOLD · M1', 'pgm1')).toBeGreaterThan(0)
		expect(matchScore('Pause GOLD · M1', 'm1g')).toBe(-1)
	})

	it('prefers word starts and runs of letters', () => {
		expect(matchScore('Gold', 'go')).toBeGreaterThan(matchScore('Big log', 'go'))
	})

	it('ignores spaces in the query', () => {
		expect(matchScore('Pause GOLD', 'pause gold')).toBeGreaterThan(0)
	})
})

describe('rankCommands', () => {
	const items = [
		{ label: 'Open sources' },
		{ label: 'Pause GOLD · M1' },
		{ label: 'Secrets', keywords: 'vault keys credentials' },
	]

	it('keeps the given order for an empty query', () => {
		expect(rankCommands(items, ' ')).toEqual(items)
	})

	it('drops what does not match and ranks the rest', () => {
		expect(rankCommands(items, 'gold').map((item) => item.label)).toEqual(['Pause GOLD · M1'])
	})

	it('finds an item through its keywords', () => {
		expect(rankCommands(items, 'vault').map((item) => item.label)).toEqual(['Secrets'])
	})
})
