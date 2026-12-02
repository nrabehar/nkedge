import { Outlet } from '@tanstack/react-router'

import { AppHeader } from './app-header'
import { usePageTitle } from './use-page-title'

export const AppLayout = () => {
	usePageTitle()

	return (
		<div className="flex min-h-dvh flex-col">
			<AppHeader />
			<main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
				<Outlet />
			</main>
		</div>
	)
}
