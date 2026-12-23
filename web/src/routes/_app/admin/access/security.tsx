import { createFileRoute } from '@tanstack/react-router'

import { SecurityPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/security')({
	staticData: { titleKey: 'adminSecurity' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'administer_platform'),
	component: SecurityPage,
})
