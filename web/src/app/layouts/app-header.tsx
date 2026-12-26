import { Link } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { cn } from '$/cn'
import { env } from '$config/env'
import { Button } from '@ui/button'
import { Logo } from '@ui/logo'
import { UserMenu, useCan } from '#/auth'

import { ThemeMenu } from '@/shared/theme/theme-menu'

export const AppHeader = ({ bleed = false }: { bleed?: boolean }) => {
	const header = appCopy.header
	const admin = useCan('open_admin')

	return (
		<header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
			<div
				className={cn(
					'flex h-14 items-center justify-between gap-4 px-4',
					bleed ? 'lg:px-5' : 'mx-auto max-w-7xl',
				)}
			>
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
					{admin && (
						<Button asChild variant="ghost">
							<Link to="/admin">{header.admin}</Link>
						</Button>
					)}
					<ThemeMenu />
					<UserMenu />
				</div>
			</div>
		</header>
	)
}
