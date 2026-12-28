import { describe, expect, it } from 'vitest'

import { MEMBER_PAGES, allowedMemberPages, splitForPhone } from './member-pages'

const page = (key: string, permission?: string) => ({
	...MEMBER_PAGES[0]!,
	key,
	...(permission ? { permission } : {}),
})

describe('member pages', () => {
	it('hides the pages the person may not open', () => {
		const pages = [page('home'), page('economy', 'use_fundamentals')]
		expect(allowedMemberPages(pages, []).map((item) => item.key)).toEqual(['home'])
		expect(allowedMemberPages(pages, ['use_fundamentals'])).toHaveLength(2)
	})

	it('keeps the first pages in the phone bar and the rest under More', () => {
		const pages = ['a', 'b', 'c', 'd', 'e'].map((key) => page(key))
		const { bar, more } = splitForPhone(pages, 4)
		expect(bar.map((item) => item.key)).toEqual(['a', 'b', 'c', 'd'])
		expect(more.map((item) => item.key)).toEqual(['e'])
	})
})
