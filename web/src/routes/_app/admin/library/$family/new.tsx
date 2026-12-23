import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { ScriptPage } from '#/admin'

const searchSchema = z.object({
	category: z.string().optional().catch(undefined),
})

const NewScriptRoute = () => {
	const { family } = Route.useParams()
	const { category } = Route.useSearch()
	return <ScriptPage key={family} family={family} category={category} />
}

export const Route = createFileRoute('/_app/admin/library/$family/new')({
	staticData: { titleKey: 'adminLibrary' },
	validateSearch: searchSchema,
	component: NewScriptRoute,
})
