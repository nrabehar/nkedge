import type { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'

import type { AppTitleKey } from '@/app/copy'
import { routeTree } from '@/routeTree.gen'
import { NotFound } from '@ui/not-found'
import { RouteError } from '@ui/route-error'
import { RoutePending } from '@ui/route-pending'

export type RouterContext = {
	queryClient: QueryClient
}

export const createAppRouter = (queryClient: QueryClient) =>
	createRouter({
		routeTree,
		context: { queryClient },
		defaultPreload: 'intent',
		defaultPreloadStaleTime: 0,
		scrollRestoration: true,
		defaultErrorComponent: RouteError,
		defaultNotFoundComponent: NotFound,
		defaultPendingComponent: RoutePending,
		defaultPendingMs: 150,
		defaultPendingMinMs: 400,
	})

declare module '@tanstack/react-router' {
	interface Register {
		router: ReturnType<typeof createAppRouter>
	}

	interface StaticDataRouteOption {
		titleKey?: AppTitleKey
		bleed?: boolean
	}
}
