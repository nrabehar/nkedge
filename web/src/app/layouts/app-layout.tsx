import { Outlet, useMatches } from '@tanstack/react-router'

import { cn } from '$/cn'

import { AppHeader } from './app-header'
import { usePageTitle } from './use-page-title'

export const AppLayout = () => {
	usePageTitle()
	const bleed = useMatches().some((match) => match.staticData.bleed)

	return (
		<div className="flex min-h-dvh flex-col">
			<AppHeader bleed={bleed} />
			<main
				id="main"
				className={cn('w-full flex-1', !bleed && 'mx-auto max-w-7xl px-4 py-8')}
			>
				<Outlet />
			</main>
		</div>
	)
}
