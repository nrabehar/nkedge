import { z } from 'zod'

import { matchesText } from '$/listing'

import {
	conditionSchema,
	LAYOUTS,
	PERIODS,
	SORTS,
	type MarketRow,
	type Period,
	type View,
	type ViewQuery,
} from '../api/schemas'

export const MARKET_TABS = ['list', 'compare'] as const

export const marketsSearchSchema = z.object({
	tab: z.enum(MARKET_TABS).optional().catch(undefined),
	view: z.string().max(64).optional().catch(undefined),
	q: z.string().max(60).optional().catch(undefined),
	match: z.enum(['all', 'any']).optional().catch(undefined),
	conditions: z.array(conditionSchema).max(12).optional().catch(undefined),
	period: z.enum(PERIODS).optional().catch(undefined),
	sort: z.enum(SORTS).optional().catch(undefined),
	descending: z.boolean().optional().catch(undefined),
	layout: z.enum(LAYOUTS).optional().catch(undefined),
})
export type MarketsSearch = z.infer<typeof marketsSearchSchema>

const DEFAULT_QUERY: ViewQuery = {
	match: 'all',
	conditions: [],
	period: 'day',
	sort: 'name',
	descending: false,
	layout: 'list',
}

const KEYS = ['match', 'conditions', 'period', 'sort', 'descending', 'layout'] as const

export const queryOf = (search: MarketsSearch, view: View | undefined): ViewQuery => {
	const base = view?.query ?? DEFAULT_QUERY
	return {
		match: search.match ?? base.match,
		conditions: search.conditions ?? base.conditions,
		period: search.period ?? base.period,
		sort: search.sort ?? base.sort,
		descending: search.descending ?? base.descending,
		layout: search.layout ?? base.layout,
	}
}

export const isEdited = (query: ViewQuery, view: View | undefined): boolean => {
	const base = view?.query ?? DEFAULT_QUERY
	return KEYS.some((key) => JSON.stringify(query[key]) !== JSON.stringify(base[key]))
}

export const withoutOverrides = (search: MarketsSearch): MarketsSearch => ({
	tab: search.tab,
	view: search.view,
	q: search.q,
})

const valueOf = (
	row: MarketRow,
	sort: ViewQuery['sort'],
	period: Period,
): number | string | null => {
	if (sort === 'name') return row.name
	if (sort === 'change') return row.metrics?.changes[period] ?? null
	if (sort === 'volatility') return row.metrics?.volatility?.ratio ?? null
	return row.news?.next ? Date.parse(row.news.next.scheduledAt) : null
}

export const arrange = (
	rows: readonly MarketRow[],
	{ sort, descending, period }: Pick<ViewQuery, 'sort' | 'descending' | 'period'>,
	text: string,
): MarketRow[] => {
	const factor = descending ? -1 : 1
	return rows
		.filter((row) => matchesText(`${row.name} ${row.symbol}`, text))
		.map((row) => ({ row, value: valueOf(row, sort, period) }))
		.toSorted((a, b) => {
			if (a.value === null || b.value === null)
				return Number(a.value === null) - Number(b.value === null)
			const order =
				typeof a.value === 'string'
					? a.value.localeCompare(String(b.value))
					: a.value - Number(b.value)
			return order === 0 ? a.row.name.localeCompare(b.row.name) : order * factor
		})
		.map(({ row }) => row)
}
