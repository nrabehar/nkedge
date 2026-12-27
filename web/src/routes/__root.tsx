import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'

import { NewVersionNotice } from '@/app/pwa/new-version-notice'
import type { RouterContext } from '@/app/router'
import { env } from '@/shared/config/env'
import { AuthBridge } from '#/auth'

const RootLayout = () => (
	<>
		<Outlet />
		<AuthBridge />
		<NewVersionNotice />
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
