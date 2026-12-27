import type { DataView } from './data-filters'

export const PAGE_TABS = ['sources', 'data', 'bias', 'storage'] as const
export type PageTab = (typeof PAGE_TABS)[number]

export type PageSearch = {
	tab: PageTab
	view: DataView
	source?: string | undefined
	q?: string | undefined
	series?: string | undefined
	doc?: string | undefined
}

export type SearchPatch = Partial<PageSearch>
