import { createFileRoute } from '@tanstack/react-router'

import { ServiceAccountsPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/service-accounts/')({
	staticData: { titleKey: 'adminServiceAccounts' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_integrations'),
	component: ServiceAccountsPage,
})
