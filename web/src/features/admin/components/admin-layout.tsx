import { IconActivity, IconBooks, IconKey, IconPlugConnected } from '@tabler/icons-react'
import { Link, Outlet } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '$/cn'

import { healthOf } from '../engine/collection'
import { useSecrets, useSources, useTargets } from '../hooks/use-admin'
import { useLibraryEntries } from '../hooks/use-library-admin'
import { adminCopy as copy } from '../copy'
import { CommandPalette } from './command-palette'
import { Led } from './state-badge'

const tab =
	'relative flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0'

const activeProps = {
	'aria-current': 'page' as const,
	className:
		'text-foreground after:absolute after:inset-x-3 after:-bottom-[0.6875rem] after:h-0.5 after:rounded-full after:bg-up',
}

const Count = ({ value, alert = false }: { value: ReactNode; alert?: boolean }) => (
	<span
		className={cn(
			'font-mono text-xs tabular-nums',
			alert ? 'text-warning' : 'text-muted-foreground/80',
		)}
	>
		{value}
	</span>
)

export const AdminLayout = () => {
	const targets = useTargets()
	const sources = useSources()
	const secrets = useSecrets()
	const entries = useLibraryEntries()
	const health = healthOf(targets.data ?? [])
	const live = (targets.data ?? []).some((target) => target.state === 'ok')

	return (
		<div className="flex flex-col gap-8">
			<div className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
				<nav
					aria-label={copy.nav.label}
					className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-2 sm:pb-2.5"
				>
					<Link
						to="/admin"
						activeOptions={{ exact: true, includeSearch: false }}
						className={tab}
						activeProps={activeProps}
					>
						<IconActivity aria-hidden="true" />
						{copy.nav.monitor}
						{targets.data &&
							(health.attention > 0 ? (
								<Count
									value={
										<>
											{health.attention}
											<span className="sr-only">
												{' '}
												{copy.monitor.readouts.attention}
											</span>
										</>
									}
									alert
								/>
							) : (
								<Led tone={live ? 'up' : 'idle'} live={live} className="size-1.5" />
							))}
					</Link>
					<Link to="/admin/sources" className={tab} activeProps={activeProps}>
						<IconPlugConnected aria-hidden="true" />
						{copy.nav.sources}
						<Count value={sources.data?.length} />
					</Link>
					<Link to="/admin/secrets" className={tab} activeProps={activeProps}>
						<IconKey aria-hidden="true" />
						{copy.nav.secrets}
						<Count value={secrets.data?.length} />
					</Link>
					<Link to="/admin/library" className={tab} activeProps={activeProps}>
						<IconBooks aria-hidden="true" />
						{copy.nav.library}
						<Count value={entries.data?.length} />
					</Link>
				</nav>
				<div className="pb-3 sm:pb-2">
					<CommandPalette />
				</div>
			</div>
			<div className="flex min-w-0 flex-col gap-8">
				<Outlet />
			</div>
		</div>
	)
}
