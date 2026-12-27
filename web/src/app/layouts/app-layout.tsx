import { Outlet, useLocation, useMatches, useRouter } from '@tanstack/react-router'

import { positionOf, useOrigin } from '@/app/navigation/origin-store'
import { cn } from '$/cn'
import { ReturnPointContext } from '$/return-point'

import { AppHeader } from './app-header'
import { usePageTitle } from './use-page-title'

export const AppLayout = () => {
	usePageTitle()
	const bleed = useMatches().some((match) => match.staticData.bleed)

	const router = useRouter()
	const location = useLocation()
	const origin = useOrigin(location)
	const point = origin && {
		title: origin.title,
		go: () => router.history.go(origin.index - positionOf(location)),
	}

	return (
		<div className="flex min-h-dvh flex-col">
			<AppHeader bleed={bleed} />
			<main
				id="main"
				className={cn('w-full flex-1', !bleed && 'mx-auto max-w-7xl px-4 py-8')}
			>
				<ReturnPointContext value={point}>
					<Outlet />
				</ReturnPointContext>
			</main>
		</div>
	)
}
