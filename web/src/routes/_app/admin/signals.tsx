import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { requirePermission } from '#/auth'
import { SIGNAL_TABS, SignalsPage } from '#/signals'

const searchSchema = z.object({ tab: z.enum(SIGNAL_TABS).catch('models').default('models') })

const SignalsRoute = () => <SignalsPage tab={Route.useSearch().tab} />

export const Route = createFileRoute('/_app/admin/signals')({
	staticData: { titleKey: 'adminSignals' },
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_signals'),
	component: SignalsRoute,
})
