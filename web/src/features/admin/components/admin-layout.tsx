import { IconActivity, IconBooks, IconKey, IconPlugConnected } from '@tabler/icons-react'
import { Link, Outlet } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '$/cn'

import { healthOf } from '../engine/collection'
import { formatBytes } from '../engine/storage'
import { useSecrets, useSources, useStorage, useTargets } from '../hooks/use-admin'
import { useLibraryEntries } from '../hooks/use-library-admin'
import { adminCopy as copy, fill } from '../copy'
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
	const { attention } = healthOf(targets.data ?? [])

	return (
		<div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="border-b lg:border-r lg:border-b-0">
				<div className="flex flex-col gap-3 p-3 lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:gap-4 lg:overflow-y-auto lg:p-4">
					<CommandPalette />
					<nav aria-label={copy.nav.label}>
						<ul className="relative flex gap-0.5 overflow-x-auto lg:flex-col lg:overflow-visible">
							<li>
								<Link
									to="/admin"
									activeOptions={{ exact: true, includeSearch: false }}
									className={item}
									activeProps={activeProps}
								>
									<IconActivity aria-hidden="true" />
									{copy.nav.monitor}
									{attention > 0 && (
										<Count alert>
											{attention}
											<span className="sr-only">
												{' '}
												{copy.monitor.readouts.attention}
											</span>
										</Count>
									)}
								</Link>
							</li>
							<li>
								<Link
									to="/admin/sources"
									className={item}
									activeProps={activeProps}
								>
									<IconPlugConnected aria-hidden="true" />
									{copy.nav.sources}
									<Count>{sources.data?.length}</Count>
								</Link>
							</li>
							<li>
								<Link
									to="/admin/secrets"
									className={item}
									activeProps={activeProps}
								>
									<IconKey aria-hidden="true" />
									{copy.nav.secrets}
									<Count>{secrets.data?.length}</Count>
								</Link>
							</li>
							<li>
								<Link
									to="/admin/library"
									className={item}
									activeProps={activeProps}
								>
									<IconBooks aria-hidden="true" />
									{copy.nav.library}
									<Count>{entries.data?.length}</Count>
								</Link>
							</li>
						</ul>
					</nav>
					<Status />
				</div>
			</aside>
			<div className="mx-auto flex w-full max-w-[90rem] min-w-0 flex-col gap-8 px-4 py-8 sm:px-6 lg:px-10">
				<Outlet />
			</div>
		</div>
	)
}
