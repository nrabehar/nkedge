import { createFileRoute } from '@tanstack/react-router'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { AdminPage } from '#/admin'

const AdminRoute = () => {
	usePageTitle()
	return <AdminPage />
}

export const Route = createFileRoute('/_app/admin')({
	staticData: { titleKey: 'admin' },
	component: AdminRoute,
})
