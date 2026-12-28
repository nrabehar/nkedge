import { createFileRoute } from '@tanstack/react-router'

import { requirePermission } from '#/auth'
import { EconomyPage, economySearchSchema, type EconomySearch } from '#/markets'

const EconomyRoute = () => {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const change = (patch: EconomySearch) =>
		void navigate({
			search: (current) => ({ ...current, ...patch }),
			replace: true,
			resetScroll: false,
		})
	return <EconomyPage search={search} onSearch={change} />
}

export const Route = createFileRoute('/_app/economy')({
	staticData: { titleKey: 'economy' },
	validateSearch: economySearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'use_fundamentals'),
	component: EconomyRoute,
})
