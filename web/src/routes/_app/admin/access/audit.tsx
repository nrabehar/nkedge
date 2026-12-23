import { createFileRoute } from '@tanstack/react-router'

import { AuditPage } from '#/access'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/access/audit')({
	staticData: { titleKey: 'adminAudit' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'view_audit'),
	component: AuditPage,
})
