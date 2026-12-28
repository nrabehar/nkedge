import { RouterProvider } from '@tanstack/react-router'

import { watchForNewVersion } from '@/app/pwa/new-version'
import { Providers } from '@/app/providers'
import { createQueryClient } from '@/app/query-client'
import { createAppRouter } from '@/app/router'
import { bindWorkspace } from '@/app/workspace-session'
import { watchInstallOffer } from '$/install-app'

const queryClient = createQueryClient()
const router = createAppRouter(queryClient)
bindWorkspace(queryClient)
watchForNewVersion()
watchInstallOffer()

export const App = () => (
	<Providers queryClient={queryClient}>
		<RouterProvider router={router} />
	</Providers>
)
