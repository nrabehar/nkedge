import { createFileRoute } from '@tanstack/react-router'

import { AdminLayout } from '#/admin'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin')({
	staticData: { titleKey: 'admin', bleed: true },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'open_admin'),
	component: AdminLayout,
})
