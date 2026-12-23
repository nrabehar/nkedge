import { createFileRoute } from '@tanstack/react-router'

import { InvitationsPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/invitations')({
	staticData: { titleKey: 'adminInvitations' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_access'),
	component: InvitationsPage,
})
