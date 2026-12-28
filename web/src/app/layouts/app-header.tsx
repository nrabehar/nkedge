import { Link } from '@tanstack/react-router'

import { appCopy } from '@/app/copy'
import { useMemberPages } from '@/app/navigation/use-member-pages'
import { GlobalSearch } from '@/app/search/global-search'
import { cn } from '$/cn'
import { env } from '$config/env'
import { Logo } from '@ui/logo'
import { UserMenu, useCan } from '#/auth'

import { ThemeMenu } from '@/shared/theme/theme-menu'
import { SaveState } from '@/shared/workspace'

import { HEADER_SLOTS } from './header-slots'

const link =
	'rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground aria-[current=page]:text-foreground focus-visible:ring-2 focus-visible:ring-ring'
const active = { 'aria-current': 'page' as const, className: 'font-medium' }

export const AppHeader = ({ bleed = false }: { bleed?: boolean }) => {
	const header = appCopy.header
	const admin = useCan('open_admin')
	const pages = useMemberPages()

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
					aria-label={`${env.appName} ${header.home}`}
					className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Logo className="h-6 w-auto text-foreground" />
					<span className="sm:hidden md:inline">{env.appName}</span>
				</Link>
				<nav
					aria-label={header.sections}
					className="mr-auto ml-2 flex items-center gap-0.5 max-sm:hidden lg:gap-1"
				>
					{pages.map(({ key, to, label, exact }) => (
						<Link
							key={key}
							to={to}
							state={{ menu: true }}
							activeOptions={{ exact: exact ?? false }}
							className={link}
							activeProps={active}
						>
							{label}
						</Link>
					))}
					{admin && (
						<>
							<span aria-hidden="true" className="mx-1.5 h-4 w-px bg-border" />
							<Link
								to="/admin"
								state={{ menu: true }}
								className={link}
								activeProps={active}
							>
								{header.admin}
							</Link>
						</>
					)}
				</nav>
				<div className="flex items-center gap-1 sm:gap-2">
					<SaveState quiet />
					<GlobalSearch />
					{HEADER_SLOTS.map(({ key, Slot }) => (
						<Slot key={key} />
					))}
					<ThemeMenu />
					<UserMenu />
				</div>
			</div>
		</header>
	)
}
