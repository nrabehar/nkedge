import { RouterProvider } from '@tanstack/react-router'

import { Providers } from '@/app/providers'
import { createQueryClient } from '@/app/query-client'
import { createAppRouter } from '@/app/router'
import { bindWorkspace } from '@/app/workspace-session'

const queryClient = createQueryClient()
const router = createAppRouter(queryClient)
bindWorkspace(queryClient)

export const App = () => (
	<Providers queryClient={queryClient}>
		<RouterProvider router={router} />
	</Providers>
)
