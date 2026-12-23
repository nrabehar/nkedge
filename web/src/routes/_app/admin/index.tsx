import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { MonitorPage, TARGET_STATES } from '#/admin'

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
	validateSearch: searchSchema,
	component: MonitorRoute,
})
