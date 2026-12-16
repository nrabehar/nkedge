import { Link } from '@tanstack/react-router'

import { useAppCopy } from '@/app/locales'
import { LanguageSwitcher } from '@/shared/i18n'
import { env } from '$config/env'
import { Button } from '@ui/button'
import { Logo } from '@ui/logo'

import { ThemeMenu } from './theme-menu'

export const AppHeader = () => {
	const { header } = useAppCopy()

	return (
		<header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
			<div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
				<Link
					to="/"
					aria-label={header.home}
					className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Logo className="h-6 w-auto text-foreground" />
					<span>{env.appName}</span>
				</Link>
				<div className="flex items-center gap-2">
					<Button asChild variant="ghost">
						<Link to="/chart">{header.chart}</Link>
					</Button>
					<Button asChild variant="ghost">
						<Link to="/admin">{header.admin}</Link>
					</Button>
					<LanguageSwitcher />
					<ThemeMenu />
				</div>
			</div>
		</header>
	)
}
