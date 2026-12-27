import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { requirePermission } from '#/auth'
import { DATA_VIEWS, FundamentalsPage, PAGE_TABS, type SearchPatch } from '#/fundamentals'

const searchSchema = z.object({
	tab: z.enum(PAGE_TABS).catch('sources').default('sources'),
	view: z.enum(DATA_VIEWS).catch('releases').default('releases'),
	source: z.string().max(64).optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
	series: z.string().max(64).optional().catch(undefined),
	doc: z.string().max(64).optional().catch(undefined),
})

const FundamentalsRoute = () => {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const change = (patch: SearchPatch) =>
		void navigate({ search: (current) => ({ ...current, ...patch }), replace: true })
	return <FundamentalsPage search={search} onChange={change} />
}

export const Route = createFileRoute('/_app/admin/fundamentals')({
	staticData: { titleKey: 'adminFundamentals' },
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_fundamentals'),
	component: FundamentalsRoute,
})
