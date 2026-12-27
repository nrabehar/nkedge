import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { MonitorPage, TARGET_STATES, allowedPages } from '#/admin'
import { requireSession } from '#/auth'

const searchSchema = z.object({
	state: z.enum(TARGET_STATES).optional().catch(undefined),
	q: z.string().optional().catch(undefined),
	series: z.string().optional().catch(undefined),
})

const MonitorRoute = () => {
	const { state, q, series } = Route.useSearch()
	return <MonitorPage state={state} query={q ?? ''} selected={series} />
}

export const Route = createFileRoute('/_app/admin/')({
	staticData: { titleKey: 'adminMonitor' },
	validateSearch: searchSchema,
	beforeLoad: async ({ context, location }) => {
		const session = await requireSession(context.queryClient, location.href)
		if (session.permissions.includes('view_monitor')) return
		const [first] = allowedPages(session.permissions, { sources: true, library: true })
		throw redirect({ to: first?.to ?? '/' })
	},
	component: MonitorRoute,
})
