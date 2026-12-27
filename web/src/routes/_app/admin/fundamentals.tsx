import { createFileRoute } from '@tanstack/react-router'

import { requirePermission } from '#/auth'
import { FundamentalsPage } from '#/fundamentals'

export const Route = createFileRoute('/_app/admin/fundamentals')({
	staticData: { titleKey: 'adminFundamentals' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_fundamentals'),
	component: FundamentalsPage,
})
