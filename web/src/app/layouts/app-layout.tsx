import { Outlet, useLocation, useMatches, useRouter } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { FirstSteps } from '@/app/guide/guide'
import { positionOf, useOrigin } from '@/app/navigation/origin-store'
import { cn } from '$/cn'
import { ReturnPointContext } from '$/return-point'

import { AppHeader } from './app-header'
import { PhoneBar } from './phone-bar'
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
			<a
				href="#main"
				className="sr-only rounded-md bg-background px-3 py-2 text-sm ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
			>
				{appCopy.header.skip}
			</a>
			<AppHeader bleed={bleed} />
			<main
				id="main"
				tabIndex={-1}
				className={cn(
					'w-full flex-1 outline-none max-sm:pb-16',
					!bleed && 'mx-auto max-w-7xl px-4 py-8',
				)}
			>
				<ReturnPointContext value={point}>
					{location.pathname === '/' && <FirstSteps />}
					<Outlet />
				</ReturnPointContext>
			</main>
			<PhoneBar />
		</div>
	)
}
