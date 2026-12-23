import { createFileRoute } from '@tanstack/react-router'

import { AppsPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/apps')({
	staticData: { titleKey: 'adminApps' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'administer_platform'),
	component: AppsPage,
})
