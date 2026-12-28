import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { requirePermission } from '#/auth'
import {
	JOURNAL_TABS,
	JournalPage,
	OUTCOMES,
	PERIODS,
	SIDES,
	SOURCES,
	STATUSES,
	type SearchPatch,
} from '#/journal'

const searchSchema = z.object({
	tab: z.enum(JOURNAL_TABS).catch('positions').default('positions'),
	period: z.enum(PERIODS).catch('all').default('all'),
	account: z.uuid().optional().catch(undefined),
	trade: z.uuid().optional().catch(undefined),
	status: z.enum(STATUSES).optional().catch(undefined),
	outcome: z.enum(OUTCOMES).optional().catch(undefined),
	side: z.enum(SIDES).optional().catch(undefined),
	source: z.enum(SOURCES).optional().catch(undefined),
	tag: z.string().max(40).optional().catch(undefined),
	q: z.string().max(100).optional().catch(undefined),
})

const JournalRoute = () => {
	const search = Route.useSearch()
	const navigate = Route.useNavigate()
	const change = (patch: SearchPatch) =>
		void navigate({ search: (current) => ({ ...current, ...patch }), replace: true })
	return <JournalPage search={search} onChange={change} />
}

export const Route = createFileRoute('/_app/journal')({
	staticData: { titleKey: 'journal' },
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'use_journal'),
	component: JournalRoute,
})
