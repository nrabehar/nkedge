import { Link, Outlet } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { accessCopy } from '#/access/copy'
import { cn } from '$/cn'

import type { AdminPageKey } from '../engine/admin-pages'
import { healthOf } from '../engine/collection'
import { formatBytes } from '../engine/storage'
import { useSecrets, useSources, useStorage, useTargets } from '../hooks/use-admin'
import { useLibraryEntries } from '../hooks/use-library-admin'
import { adminCopy as copy, fill } from '../copy'
import { PAGE_ICONS, PAGE_LABELS, useAdminPages } from './admin-pages-ui'
import { CommandPalette } from './command-palette'

const item =
	'flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0'

const activeProps = {
	'aria-current': 'page' as const,
	className: 'bg-accent font-medium text-foreground',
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

const Status = () => {
	const targets = useTargets()
	const storage = useStorage()
	const all = targets.data ?? []
	if (all.length === 0) return null
	const { attention } = healthOf(all)

	return (
		<p className="mt-auto hidden flex-col gap-1 border-t pt-4 text-xs text-muted-foreground lg:flex">
			<span className={cn(attention > 0 && 'text-warning')}>
				{attention > 0
					? fill(copy.system.attention, { count: attention, total: all.length })
					: fill(copy.system.healthy, { total: all.length })}
			</span>
			{storage.data && (
				<span>{fill(copy.system.stored, { bytes: formatBytes(storage.data.bytes) })}</span>
			)}
		</p>
	)
}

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
	const sections = [
		{
			key: 'data',
			label: copy.nav.label,
			pages: pages.filter((page) => page.section === 'data'),
		},
		{
			key: 'access',
			label: accessCopy.nav.access,
			pages: pages.filter((page) => page.section === 'access'),
		},
	].filter((section) => section.pages.length > 0)

	return (
		<div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="border-b lg:border-r lg:border-b-0">
				<div className="flex flex-col gap-3 p-3 lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:gap-4 lg:overflow-y-auto lg:p-4">
					<CommandPalette />
					{sections.map((section) => (
						<nav
							key={section.key}
							aria-label={section.label}
							className="flex flex-col gap-1"
						>
							{section.key === 'access' && (
								<h2 className="hidden px-2.5 pt-2 text-xs font-medium text-muted-foreground lg:block">
									{section.label}
								</h2>
							)}
							<ul className="relative flex gap-0.5 overflow-x-auto lg:flex-col lg:overflow-visible">
								{section.pages.map((page) => {
									const Icon = PAGE_ICONS[page.key]
									return (
										<li key={page.key}>
											<Link
												to={page.to}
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
						</nav>
					))}
					<Status />
				</div>
			</aside>
			<div className="mx-auto flex w-full max-w-[90rem] min-w-0 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-10">
				<Outlet />
			</div>
		</div>
	)
}
