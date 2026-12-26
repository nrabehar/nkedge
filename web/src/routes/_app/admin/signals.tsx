import { createFileRoute } from '@tanstack/react-router'

import { requirePermission } from '#/auth'
import { SignalsPage } from '#/signals'

export const Route = createFileRoute('/_app/admin/signals')({
	staticData: { titleKey: 'adminSignals' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_signals'),
	component: SignalsPage,
})
