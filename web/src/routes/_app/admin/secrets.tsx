import { createFileRoute } from '@tanstack/react-router'

import { SecretsPage } from '#/admin'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/secrets')({
	staticData: { titleKey: 'adminSecrets' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_secrets'),
	component: SecretsPage,
})
