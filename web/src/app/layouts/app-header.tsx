import { Link } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { cn } from '$/cn'
import { env } from '$config/env'
import { Logo } from '@ui/logo'
import { UserMenu, useCan } from '#/auth'

import { ThemeMenu } from '@/shared/theme/theme-menu'

const link =
	'rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground aria-[current=page]:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
const active = { 'aria-current': 'page' as const, className: 'font-medium' }

export const AppHeader = ({ bleed = false }: { bleed?: boolean }) => {
	const header = appCopy.header
	const admin = useCan('open_admin')

	return (
		<header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
			<div
				className={cn(
					'flex h-14 items-center justify-between gap-2 px-4 sm:gap-4',
					bleed ? 'lg:px-5' : 'mx-auto max-w-7xl',
				)}
			>
				<Link
					to="/"
					state={{ menu: true }}
					aria-label={header.home}
					className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Logo className="h-6 w-auto text-foreground" />
					<span className="hidden sm:inline">{env.appName}</span>
				</Link>
				<nav
					aria-label={header.sections}
					className="mr-auto flex items-center gap-1 sm:ml-4"
				>
					<Link
						to="/"
						state={{ menu: true }}
						activeOptions={{ exact: true }}
						className={cn(link, 'max-sm:hidden')}
						activeProps={active}
					>
						{header.home}
					</Link>
					<Link to="/chart" state={{ menu: true }} className={link} activeProps={active}>
						{header.chart}
					</Link>
					{admin && (
						<Link
							to="/admin"
							state={{ menu: true }}
							className={link}
							activeProps={active}
						>
							{header.admin}
						</Link>
					)}
				</nav>
				<div className="flex items-center gap-1 sm:gap-2">
					<ThemeMenu />
					<UserMenu />
				</div>
			</div>
		</header>
	)
}
