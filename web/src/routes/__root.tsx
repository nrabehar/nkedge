import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'

import type { RouterContext } from '@/app/router'
import { env } from '@/shared/config/env'

const RootLayout = () => (
	<>
		<Outlet />
		{env.devtools && (
			<>
				<ReactQueryDevtools buttonPosition="bottom-left" />
				<TanStackRouterDevtools position="bottom-right" />
			</>
		)}
	</>
)

export const Route = createRootRouteWithContext<RouterContext>()({
	component: RootLayout,
})
