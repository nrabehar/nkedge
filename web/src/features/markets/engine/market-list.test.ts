import { describe, expect, it } from 'vitest'

import type { MarketRow, View } from '../api/schemas'
import { arrange, isEdited, marketsSearchSchema, queryOf } from './market-list'

const row = (name: string, day: number | null): MarketRow =>
	({
		id: name,
		name,
		symbol: name.toUpperCase(),
		metrics: day === null ? null : { changes: { day }, volatility: null },
		news: null,
	}) as unknown as MarketRow

const view: View = {
	id: 'calm',
	name: null,
	count: 1,
	query: {
		match: 'all',
		conditions: [{ kind: 'volatility', level: 'calm' }],
		period: 'week',
		sort: 'volatility',
		descending: false,
		layout: 'list',
	},
}

describe('market list', () => {
	it('sorts and leaves markets without data at the end', () => {
		const rows = [row('Gold', null), row('Bitcoin', 0.01), row('Euro', -0.02)]
		const order = (descending: boolean) =>
			arrange(rows, { sort: 'change', descending, period: 'day' }, '').map(({ id }) => id)
		expect(order(true)).toEqual(['Bitcoin', 'Euro', 'Gold'])
		expect(order(false)).toEqual(['Euro', 'Bitcoin', 'Gold'])
	})

	it('finds a market by name or symbol', () => {
		const rows = [row('Gold', 0), row('Bitcoin', 0)]
		expect(
			arrange(rows, { sort: 'name', descending: false, period: 'day' }, 'bit'),
		).toHaveLength(1)
	})

	it('starts from the chosen list and applies the changes on top', () => {
		expect(queryOf({}, view).period).toBe('week')
		expect(isEdited(queryOf({}, view), view)).toBe(false)
		const changed = queryOf({ period: 'day' }, view)
		expect(changed.conditions).toHaveLength(1)
		expect(isEdited(changed, view)).toBe(true)
	})

	it('ignores broken links', () => {
		expect(
			marketsSearchSchema.parse({ period: 'century', conditions: [{ kind: 'x' }] }),
		).toEqual({ period: undefined, conditions: undefined })
	})
})
