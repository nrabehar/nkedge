import { SIDES, SOURCES, type TradeFilters } from '../api/journal-api'

export const JOURNAL_TABS = ['positions', 'trades', 'results'] as const
export type JournalTab = (typeof JOURNAL_TABS)[number]
export const PERIODS = ['30', '90', '365', 'all'] as const
export type Period = (typeof PERIODS)[number]
export const OUTCOMES = ['win', 'loss', 'unknown'] as const
export const STATUSES = ['open', 'closed'] as const
export { SIDES, SOURCES }

export type JournalSearch = Pick<
	TradeFilters,
	'account' | 'status' | 'outcome' | 'side' | 'source' | 'tag' | 'q'
> & {
	tab: JournalTab
	period: Period
	trade?: string | undefined
}
export type SearchPatch = Partial<JournalSearch>

export const filtersOf = (search: JournalSearch): TradeFilters => ({
	account: search.account,
	status: search.status,
	outcome: search.outcome,
	side: search.side,
	source: search.source,
	tag: search.tag,
	q: search.q,
})

export const NO_FILTER = {
	status: undefined,
	outcome: undefined,
	side: undefined,
	source: undefined,
	tag: undefined,
	q: undefined,
} as const satisfies SearchPatch

export const isFiltering = (search: JournalSearch): boolean =>
	(['status', 'outcome', 'side', 'source', 'tag', 'q'] as const).some((key) =>
		Boolean(search[key]),
	)

export const periodStart = (period: Period, now: Date): string | undefined =>
	period === 'all'
		? undefined
		: new Date(
				now.getFullYear(),
				now.getMonth(),
				now.getDate() - Number(period) + 1,
			).toISOString()
