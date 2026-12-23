import { createFileRoute } from '@tanstack/react-router'

import { NewSourcePage } from '#/admin'

export const Route = createFileRoute('/_app/admin/sources/new')({
	staticData: { titleKey: 'adminSources' },
	component: NewSourcePage,
})
