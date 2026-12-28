import { createFileRoute } from '@tanstack/react-router'

import { MarketPage, marketsSearchSchema, type MarketsSearch } from '#/markets'

const MarketRoute = () => {
	const { marketId } = Route.useParams()
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const change = (next: MarketsSearch) =>
		void navigate({ search: next, replace: true, resetScroll: false })
	return <MarketPage key={marketId} id={marketId} search={search} onSearch={change} />
}

export const Route = createFileRoute('/_app/markets/$marketId')({
	staticData: { titleKey: 'markets' },
	validateSearch: marketsSearchSchema,
	component: MarketRoute,
})
