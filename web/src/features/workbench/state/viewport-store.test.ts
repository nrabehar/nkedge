import { describe, expect, it } from 'vitest'

import { parseViews, viewKey, withView } from './viewport-store'

const view = { span: 120, offset: 10, toTime: null }

describe('viewport store', () => {
	it('keys a view by instrument and resolution', () => {
		expect(viewKey('gold', 'M15')).toBe('gold|M15')
	})

	it('reads nothing back from missing or corrupt storage', () => {
		expect(parseViews(null)).toEqual({})
		expect(parseViews('{oops')).toEqual({})
		expect(parseViews(JSON.stringify({ a: { span: -1, offset: 0, toTime: null } }))).toEqual({})
	})

	it('keeps one view per key and puts the latest one last', () => {
		const first = withView({}, 'a', view)
		const second = withView(first, 'b', view)
		const again = withView(second, 'a', { ...view, span: 50 })
		expect(Object.keys(again)).toEqual(['b', 'a'])
		expect(again['a']?.span).toBe(50)
	})

	it('drops the oldest views beyond the limit', () => {
		let views = {}
		for (let index = 0; index < 205; index += 1) views = withView(views, `k${index}`, view)
		expect(Object.keys(views)).toHaveLength(200)
		expect(views).not.toHaveProperty('k0')
		expect(views).toHaveProperty('k204')
	})
})
