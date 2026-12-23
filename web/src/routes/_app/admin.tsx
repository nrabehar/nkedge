import { createFileRoute } from '@tanstack/react-router'

import { AdminLayout } from '#/admin'

export const Route = createFileRoute('/_app/admin')({
	staticData: { titleKey: 'admin', bleed: true },
	component: AdminLayout,
})
