import { useLocation } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'

import { commonCopy } from '@/shared/copy'
import { CommandPalette } from '@ui/command-palette'

const GlobalCommands = lazy(() => import('./global-commands'))

export const GlobalSearch = () => {
	const inAdmin = useLocation({ select: ({ pathname }) => pathname.startsWith('/admin') })
	if (inAdmin) return null

	return (
		<CommandPalette compact>
			{(close) => (
				<Suspense
					fallback={
						<p className="px-4 py-5 text-sm text-muted-foreground">
							{commonCopy.loading}
						</p>
					}
				>
					<GlobalCommands onDone={close} />
				</Suspense>
			)}
		</CommandPalette>
	)
}
