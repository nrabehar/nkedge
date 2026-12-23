import { createFileRoute } from '@tanstack/react-router'

import { SourcesPage } from '#/admin'

export const Route = createFileRoute('/_app/admin/sources/')({
	staticData: { titleKey: 'adminSources' },
	component: SourcesPage,
})
