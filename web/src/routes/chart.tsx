import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { usePageTitle } from '@/app/layouts/use-page-title'
import { requireSession } from '#/auth'
import { WorkbenchPage, loadCatalog, openMarket } from '#/workbench'

const searchSchema = z.object({
	market: z.uuid().optional().catch(undefined),
	interval: z.string().max(8).optional().catch(undefined),
})

const ChartRoute = () => {
	usePageTitle()
	return <WorkbenchPage />
}

export const Route = createFileRoute('/chart')({
	staticData: { titleKey: 'chart' },
	validateSearch: searchSchema,
	beforeLoad: async ({ context, location, search, preload }) => {
		await requireSession(context.queryClient, location.href)
		if (preload || !search.market) return
		openMarket(search.market, search.interval)
		throw redirect({ to: '/chart', replace: true })
	},
	loader: loadCatalog,
	component: ChartRoute,
})
