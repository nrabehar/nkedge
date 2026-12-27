import { describe, expect, it } from 'vitest'

import { recordVisit, type Entry } from './origin'

const entry = (index: number, path: string, menu = false): Entry => ({
	key: `k${index}`,
	index,
	path,
	menu,
})

describe('recordVisit', () => {
	it('remembers the page a link was followed from', () => {
		const origins = recordVisit(
			{},
			entry(3, '/admin/sources/1'),
			entry(4, '/admin/secrets'),
			'Source',
		)
		expect(origins.k4).toEqual({ title: 'Source', index: 3 })
	})

	it('treats home and monitor as places to come back to', () => {
		expect(recordVisit({}, entry(0, '/'), entry(1, '/admin/signals'), 'Home').k1).toEqual({
			title: 'Home',
			index: 0,
		})
		expect(
			recordVisit({}, entry(0, '/admin/'), entry(1, '/admin/sources/1'), 'Monitor').k1,
		).toEqual({ title: 'Monitor', index: 0 })
	})

	it('leaves the menu and the breadcrumb alone', () => {
		expect(
			recordVisit({}, entry(0, '/admin/sources'), entry(1, '/admin/secrets', true), 'Sources')
				.k1,
		).toBeNull()
		expect(
			recordVisit({}, entry(0, '/admin/sources'), entry(1, '/admin/sources/1'), 'Sources').k1,
		).toBeNull()
	})

	it('keeps the way back while tabs or filters change', () => {
		const arrived = recordVisit({}, entry(0, '/'), entry(1, '/admin/signals'), 'Home')
		const tab = recordVisit(
			arrived,
			entry(1, '/admin/signals'),
			entry(2, '/admin/signals'),
			'Signals',
		)
		expect(tab.k2).toEqual({ title: 'Home', index: 0 })
	})

	it('does not rewrite an entry reached again with the browser buttons', () => {
		const arrived = recordVisit({}, entry(0, '/'), entry(1, '/admin/signals'), 'Home')
		expect(recordVisit(arrived, entry(2, '/admin/ai'), entry(1, '/admin/signals'), 'AI')).toBe(
			arrived,
		)
	})
})
