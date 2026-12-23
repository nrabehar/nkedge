import { createFileRoute } from '@tanstack/react-router'

import { AppLayout } from '@/app/layouts/app-layout'
import { requireSession } from '#/auth'

export const Route = createFileRoute('/_app')({
	beforeLoad: ({ context, location }) => requireSession(context.queryClient, location.href),
	component: AppLayout,
})
