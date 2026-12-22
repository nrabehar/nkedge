import { describe, expect, it } from 'vitest'

import type { LibraryCatalogPayload, LibraryEntry } from '../api/library-api'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import { catalog, catalogFrom, setCatalog } from './catalog'
import { categoryLabel, groupBuiltins } from './script-library'

const family = (slug: string, scriptKind = slug) => ({
	slug,
	scriptKind,
	name: slug,
	labels: {},
	icon: null,
	sortOrder: 0,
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
	sortOrder: 0,
	revision: 1,
	...patch,
})

const payload = (entries: LibraryEntry[]): LibraryCatalogPayload => ({
	families: [family('tool'), family('indicator'), family('strategy'), family('library')],
	categories: [
		{
			family: 'indicator',
			slug: 'custom',
			name: 'Custom',
			labels: { fr: 'Sur mesure' },
			icon: null,
			sortOrder: 0,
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
				entry({ family: 'tool', slug: 'bad', category: 'nope', icon: 'long' }),
				entry({ family: 'library', slug: 'lib' }),
			]),
		)
		expect(result.scripts.map((item) => item.id)).toEqual(['builtin:demo', 'builtin:strat'])
		expect(result.tools.map((item) => item.id)).toEqual(['builtin:tool:long'])
	})

	it('keeps the current catalog when the server returns nothing', () => {
		const before = catalog()
		setCatalog(payload([]))
		expect(catalog()).toBe(before)
	})

	it('labels a category from the stored languages, then the copy, then the name', () => {
		setCatalog(payload([entry({})]))
		expect(categoryLabel({}, 'custom', 'fr', ['indicator'])).toBe('Sur mesure')
		expect(categoryLabel({}, 'custom', 'en', ['indicator'])).toBe('Custom')
		expect(categoryLabel({ custom: 'From copy' }, 'custom', 'en', ['indicator'])).toBe(
			'From copy',
		)
		expect(categoryLabel({}, 'unknown-slug', 'en', ['indicator'])).toBe('Unknown slug')
		expect(groupBuiltins('').map((group) => group.category)).toEqual(['custom'])
	})
})
