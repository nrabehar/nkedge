import { createFileRoute } from '@tanstack/react-router'

import { AiPage } from '#/ai'
import { requirePermission } from '#/auth'

export const Route = createFileRoute('/_app/admin/ai')({
	staticData: { titleKey: 'adminAi' },
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location.href, 'manage_ai'),
	component: AiPage,
})
