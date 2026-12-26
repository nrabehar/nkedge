import { createFileRoute } from '@tanstack/react-router'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { requireSession } from '#/auth'
import { WorkbenchPage, loadCatalog } from '#/workbench'

const ChartRoute = () => {
	usePageTitle()
	return <WorkbenchPage />
}

export const Route = createFileRoute('/chart')({
	staticData: { titleKey: 'chart' },
	beforeLoad: ({ context, location }) => requireSession(context.queryClient, location.href),
	loader: loadCatalog,
	component: ChartRoute,
})
