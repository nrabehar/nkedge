import { IconChevronDown } from '@tabler/icons-react'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'

import { cn } from '$/cn'

import { pageSections, type AdminPageKey, type AdminSection } from '../engine/admin-pages'
import { healthOf } from '../engine/collection'
import { useSecrets, useSources, useTargets } from '../hooks/use-admin'
import { useLibraryEntries } from '../hooks/use-library-admin'
import { adminCopy as copy } from '../copy'
import { PAGE_ICONS, PAGE_LABELS, useAdminPages } from './admin-pages-ui'
import { CommandPalette } from './command-palette'

const item =
	'flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-1 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-[current=page]:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0'

const activeProps = {
	'aria-current': 'page' as const,
	className: 'bg-accent font-medium',
}

const Count = ({ children, alert = false }: { children: ReactNode; alert?: boolean }) => (
	<span
		className={cn(
			'ml-auto pl-3 text-xs tabular-nums',
			alert ? 'font-medium text-warning' : 'text-muted-foreground',
		)}
	>
		{children}
	</span>
)

const ALWAYS_OPEN: ReadonlySet<AdminSection> = new Set(['markets', 'analysis', 'platform'])

export const AdminLayout = () => {
	const targets = useTargets()
	const sources = useSources()
	const secrets = useSecrets()
	const entries = useLibraryEntries()
	const pages = useAdminPages()
	const { attention } = healthOf(targets.data ?? [])
	const counts: Partial<Record<AdminPageKey, ReactNode>> = {
		sources: sources.data?.length,
		secrets: secrets.data?.length,
		library: entries.data?.length,
	}
	const path = useLocation({ select: (location) => location.pathname })
	const [toggled, setToggled] = useState<Partial<Record<AdminSection, boolean>>>({})
	const sections = pageSections(pages).map((section) => ({
		...section,
		open:
			toggled[section.key] ??
			(ALWAYS_OPEN.has(section.key) ||
				section.pages.some((page) => page.to !== '/admin' && path.startsWith(page.to))),
	}))

	return (
		<div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="border-b lg:border-r lg:border-b-0">
				<div className="flex flex-col gap-3 p-3 lg:sticky lg:top-[57px] lg:h-[calc(100dvh-57px)] lg:gap-3 lg:overflow-y-auto lg:px-4 lg:py-3">
					<CommandPalette />
					<nav
						aria-label={copy.nav.label}
						className="flex gap-4 overflow-x-auto no-scrollbar lg:flex-col lg:gap-1.5 lg:overflow-visible"
					>
						{sections.map((section) => (
							<div key={section.key} className="flex shrink-0 flex-col gap-0.5">
								<h2>
									<button
										type="button"
										aria-expanded={section.open}
										onClick={() =>
											setToggled((current) => ({
												...current,
												[section.key]: !section.open,
											}))
										}
										className="group flex w-full items-center justify-between rounded-md px-2.5 py-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-lg:pointer-events-none"
									>
										{copy.nav.sections[section.key]}
										<IconChevronDown
											aria-hidden="true"
											className="size-3.5 -rotate-90 transition-transform group-aria-expanded:rotate-0 max-lg:hidden"
										/>
									</button>
								</h2>
								<ul
									className={cn(
										'flex gap-0.5 lg:flex-col',
										!section.open && 'lg:hidden',
									)}
								>
									{section.pages.map((page) => {
										const Icon = PAGE_ICONS[page.key]
										return (
											<li key={page.key}>
												<Link
													to={page.to}
													state={{ menu: true }}
													activeOptions={{
														exact: page.key === 'monitor',
														includeSearch: false,
													}}
													className={item}
													activeProps={activeProps}
												>
													<Icon aria-hidden="true" />
													{PAGE_LABELS[page.key]}
													{page.key === 'monitor' && attention > 0 && (
														<Count alert>
															{attention}
															<span className="sr-only">
																{' '}
																{copy.monitor.readouts.attention}
															</span>
														</Count>
													)}
													{counts[page.key] !== undefined && (
														<Count>{counts[page.key]}</Count>
													)}
												</Link>
											</li>
										)
									})}
								</ul>
							</div>
						))}
					</nav>
				</div>
			</aside>
			<div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
				<Outlet />
			</div>
		</div>
	)
}
