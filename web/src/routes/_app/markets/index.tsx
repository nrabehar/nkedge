import { createFileRoute } from '@tanstack/react-router'

import { MarketsPage, marketsSearchSchema, type MarketsSearch } from '#/markets'

const MarketsRoute = () => {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const change = (next: MarketsSearch) =>
		void navigate({ search: next, replace: true, resetScroll: false })
	return <MarketsPage search={search} onSearch={change} />
}

export const Route = createFileRoute('/_app/markets/')({
	staticData: { titleKey: 'markets' },
	validateSearch: marketsSearchSchema,
	component: MarketsRoute,
})
