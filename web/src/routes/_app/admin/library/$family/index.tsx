import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { FamilyPage } from '#/admin'

const searchSchema = z.object({
	category: z.string().optional().catch(undefined),
	q: z.string().optional().catch(undefined),
})

const FamilyRoute = () => {
	const { family } = Route.useParams()
	const { category, q } = Route.useSearch()
	return <FamilyPage key={family} family={family} category={category} query={q ?? ''} />
}

export const Route = createFileRoute('/_app/admin/library/$family/')({
	staticData: { titleKey: 'adminLibrary' },
	validateSearch: searchSchema,
	component: FamilyRoute,
})
