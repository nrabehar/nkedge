import { describe, expect, it } from 'vitest'

import type { LibraryCatalogPayload, LibraryEntry } from '../api/library-api'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import { catalog, catalogFrom, setCatalog } from './catalog'
import { categoryLabel, groupBuiltins } from './script-library'

const family = (slug: string, scriptKind = slug) => ({
	slug,
	scriptKind,
	name: slug,
	icon: null,
})

const entry = (patch: Partial<LibraryEntry>): LibraryEntry => ({
	id: '00000000-0000-4000-8000-000000000000',
	family: 'indicator',
	category: 'custom',
	slug: 'demo',
	name: 'Demo',
	source: 'indicator "Demo"',
	icon: null,
	seed: null,
	...patch,
})

const payload = (entries: LibraryEntry[]): LibraryCatalogPayload => ({
	families: [family('tool'), family('indicator'), family('strategy'), family('library')],
	categories: [
		{
			family: 'indicator',
			slug: 'custom',
			name: 'Custom',
			icon: null,
			toolbar: null,
		},
	],
	entries,
})

describe('catalog', () => {
	it('starts from the bundled library', () => {
		expect(catalog().tools).toBe(BUNDLED_TOOLS)
		expect(catalog().scripts).toBe(BUNDLED_SCRIPTS)
	})

	it('maps entries to scripts and tools through the script kind of their family', () => {
		const result = catalogFrom(
			payload([
				entry({}),
				entry({ family: 'strategy', slug: 'strat', category: 'strategy' }),
				entry({ family: 'tool', slug: 'long', category: 'positions', icon: 'long' }),
				entry({ family: 'tool', slug: 'extra', category: 'nope', icon: 'long' }),
				entry({ family: 'library', slug: 'lib' }),
			]),
		)
		expect(result.scripts.map((item) => item.id)).toEqual(['builtin:demo', 'builtin:strat'])
		expect(result.tools.map((item) => item.id)).toEqual([
			'builtin:tool:long',
			'builtin:tool:extra',
		])
	})

	it('keeps the bundled items of every kind the server does not have', () => {
		const result = catalogFrom(
			payload([entry({ family: 'strategy', slug: 'strat', category: 'strategy' })]),
		)
		const strategies = result.scripts.filter((item) => item.category === 'strategy')
		expect(result.tools).toBe(BUNDLED_TOOLS)
		expect(strategies.map((item) => item.id)).toEqual(['builtin:strat'])
		expect(result.scripts).toHaveLength(
			BUNDLED_SCRIPTS.filter((item) => item.category !== 'strategy').length + 1,
		)
	})

	it('keeps the current catalog when the server returns nothing', () => {
		const before = catalog()
		setCatalog(payload([]))
		expect(catalog()).toBe(before)
	})

	it('labels a category from its stored name, then the copy, then the humanized slug', () => {
		setCatalog(payload([entry({})]))
		expect(categoryLabel({}, 'custom', ['indicator'])).toBe('Custom')
		expect(categoryLabel({ other: 'From copy' }, 'other', ['indicator'])).toBe('From copy')
		expect(categoryLabel({}, 'unknown-slug', ['indicator'])).toBe('Unknown slug')
		expect(groupBuiltins('').map((group) => group.category)).toEqual(['custom', 'strategy'])
	})
})
