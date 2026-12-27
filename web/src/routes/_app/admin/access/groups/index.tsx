import { createFileRoute } from '@tanstack/react-router'

import { GroupsPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/groups/')({
	staticData: { titleKey: 'adminGroups' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_access', 'view_audit'),
	component: GroupsPage,
})
