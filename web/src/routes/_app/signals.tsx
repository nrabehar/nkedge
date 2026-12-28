import { createFileRoute } from '@tanstack/react-router'

import { requirePermission } from '#/auth'
import { ResultsPage } from '#/signals'

export const Route = createFileRoute('/_app/signals')({
	staticData: { titleKey: 'signals' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'use_signals'),
	component: ResultsPage,
})
