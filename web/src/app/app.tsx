import { RouterProvider } from '@tanstack/react-router'

import { Providers } from '@/app/providers'
import { createQueryClient } from '@/app/query-client'
import { createAppRouter } from '@/app/router'

const queryClient = createQueryClient()
const router = createAppRouter(queryClient)

export const App = () => (
	<Providers queryClient={queryClient}>
		<RouterProvider router={router} />
	</Providers>
)
