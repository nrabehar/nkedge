import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { PERMISSION_TABS, PermissionsPage } from '#/access'
import { requirePermission } from '#/auth'

const searchSchema = z.object({ tab: z.enum(PERMISSION_TABS).catch('given').default('given') })

const PermissionsRoute = () => <PermissionsPage tab={Route.useSearch().tab} />

export const Route = createFileRoute('/_app/admin/access/permissions')({
	staticData: { titleKey: 'adminPermissions' },
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_access', 'view_audit'),
	component: PermissionsRoute,
})
