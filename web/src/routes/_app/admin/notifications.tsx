import { createFileRoute } from '@tanstack/react-router'

import { requirePermission } from '#/auth'
import { NotificationAdminPage } from '#/notifications'

export const Route = createFileRoute('/_app/admin/notifications')({
	staticData: { titleKey: 'adminNotifications' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_integrations'),
	component: NotificationAdminPage,
})
