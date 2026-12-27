import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { SourcePage } from '#/admin'

const searchSchema = z.object({ series: z.string().optional().catch(undefined) })

const SourceRoute = () => {
	const { sourceId } = Route.useParams()
	const { series } = Route.useSearch()
	return <SourcePage key={sourceId} sourceId={sourceId} selected={series} />
}

export const Route = createFileRoute('/_app/admin/sources/$sourceId')({
	staticData: { titleKey: 'adminSource' },
	validateSearch: searchSchema,
	component: SourceRoute,
})
