import { describe, expect, it } from 'vitest'

import type { LibraryEntry } from '../api/library-api'

import { BUNDLED_SCRIPTS, BUNDLED_TOOLS } from './bundled-library'
import { catalog, catalogFrom, setCatalog } from './catalog'

const entry = (patch: Partial<LibraryEntry>): LibraryEntry => ({
	id: '00000000-0000-4000-8000-000000000000',
	kind: 'indicator',
	slug: 'demo',
	category: 'custom',
	name: 'Demo',
	source: 'indicator "Demo"',
	icon: null,
	seed: null,
	sortOrder: 0,
	enabled: true,
	revision: 1,
	...patch,
})

describe('catalog', () => {
	it('starts from the bundled library', () => {
		expect(catalog().tools).toBe(BUNDLED_TOOLS)
		expect(catalog().scripts).toBe(BUNDLED_SCRIPTS)
	})

	it('maps entries to scripts and tools', () => {
		const result = catalogFrom([
			entry({}),
			entry({ kind: 'strategy', slug: 'strat', category: 'strategy' }),
			entry({ kind: 'tool', slug: 'long', category: 'positions', icon: 'long' }),
			entry({ kind: 'tool', slug: 'bad', category: 'nope', icon: 'long' }),
			entry({ kind: 'library', slug: 'lib' }),
		])
		expect(result.scripts.map((item) => item.id)).toEqual(['builtin:demo', 'builtin:strat'])
		expect(result.tools.map((item) => item.id)).toEqual(['builtin:tool:long'])
	})

	it('keeps the current catalog when the server returns nothing', () => {
		const before = catalog()
		setCatalog([])
		expect(catalog()).toBe(before)
	})
})
