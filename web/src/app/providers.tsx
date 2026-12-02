import { QueryClientProvider } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ThemeProvider } from '@/shared/theme/theme-provider'
import { Toaster } from '@ui/toast'
import { TooltipProvider } from '@ui/tooltip'

export const Providers = ({
	queryClient,
	children,
}: {
	queryClient: QueryClient
	children: ReactNode
}) => (
	<ThemeProvider>
		<TooltipProvider>
			<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
			<Toaster />
		</TooltipProvider>
	</ThemeProvider>
)
