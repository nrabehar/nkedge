import { createFileRoute } from '@tanstack/react-router'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { WorkbenchPage } from '#/workbench'

const ChartRoute = () => {
	usePageTitle()
	return <WorkbenchPage />
}

export const Route = createFileRoute('/chart')({
	staticData: { titleKey: 'chart' },
	component: ChartRoute,
})
