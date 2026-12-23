import { createFileRoute } from '@tanstack/react-router'

import { PermissionsPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/permissions')({
	staticData: { titleKey: 'adminPermissions' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'open_admin'),
	component: PermissionsPage,
})
