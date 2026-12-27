import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { SourcesPage } from '#/admin'

const searchSchema = z.object({ series: z.string().optional().catch(undefined) })

const SourcesRoute = () => <SourcesPage selected={Route.useSearch().series} />

export const Route = createFileRoute('/_app/admin/sources/')({
	staticData: { titleKey: 'adminSources' },
	validateSearch: searchSchema,
	component: SourcesRoute,
})
