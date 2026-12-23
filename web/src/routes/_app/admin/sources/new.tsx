import { createFileRoute } from '@tanstack/react-router'

import { NewSourcePage } from '#/admin'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/sources/new')({
	staticData: { titleKey: 'adminSources' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_sources'),
	component: NewSourcePage,
})
