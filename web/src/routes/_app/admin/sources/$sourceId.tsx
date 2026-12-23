import { createFileRoute } from '@tanstack/react-router'

import { SourcePage } from '#/admin'

const SourceRoute = () => {
	const { sourceId } = Route.useParams()
	return <SourcePage key={sourceId} sourceId={sourceId} />
}

export const Route = createFileRoute('/_app/admin/sources/$sourceId')({
	staticData: { titleKey: 'adminSources' },
	component: SourceRoute,
})
