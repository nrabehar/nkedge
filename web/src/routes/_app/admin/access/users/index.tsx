import { createFileRoute } from '@tanstack/react-router'

import { UsersPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/users/')({
	staticData: { titleKey: 'adminUsers' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_users'),
	component: UsersPage,
})
