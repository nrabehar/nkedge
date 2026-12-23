import { IconChevronRight, IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { Button } from '@ui/button'
import { ProviderLogo } from '@ui/provider-logo'

import type { AdminTarget } from '../api/admin-api'
import { groupTargets, healthOf } from '../engine/collection'
import { pickMiddle } from '../engine/signal'
import { useProviders, useResolutionOrder, useSources, useTargets } from '../hooks/use-admin'
import { adminCopy as copy, count, fill } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'
import { EnabledBadge } from './state-badge'
import { SeriesTrace } from './channel'

const AddSource = () => (
	<Button asChild size="sm">
		<Link to="/admin/sources/new">
			<IconPlus aria-hidden="true" />
			{copy.sources.add}
		</Link>
	</Button>
)

const Lane = ({ target }: { target: AdminTarget }) => (
	<li className="flex min-w-0 flex-col gap-1">
		<span className="flex items-baseline justify-between gap-1 font-mono text-[0.65rem]">
			<span className="truncate font-semibold">{target.symbol}</span>
			<span className="text-muted-foreground">{target.resolution}</span>
		</span>
		<SeriesTrace target={target} className="h-8" />
	</li>
)

export const SourcesPage = () => {
	const sources = useSources()
	const providers = useProviders()
	const targets = useTargets()
	const order = useResolutionOrder()
	const list = (sources.data ?? []).toSorted((a, b) => a.name.localeCompare(b.name))

	return (
		<>
			<AdminHeader
				title={copy.sources.title}
				description={copy.sources.description}
				actions={<AddSource />}
			/>
			{sources.isPending && <AdminLoading />}
			{sources.data?.length === 0 && (
				<AdminNotice action={<AddSource />}>{copy.sources.empty}</AdminNotice>
			)}
			<ul className="grid gap-3">
				{list.map((source) => {
					const provider = providers.data?.find((item) => item.type === source.provider)
					const own = (targets.data ?? []).filter((item) => item.source === source.name)
					const health = healthOf(own)
					const lanes = groupTargets(own, order).flatMap((group) => {
						const target = pickMiddle(group.targets)
						return target ? [target] : []
					})
					return (
						<li key={source.id}>
							<Link
								to="/admin/sources/$sourceId"
								params={{ sourceId: source.id }}
								className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-xl border bg-card p-4 transition-colors outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring"
							>
								<ProviderLogo
									label={provider?.label ?? source.provider}
									logo={provider?.logo}
									className="size-9"
								/>
								<div className="flex min-w-0 flex-1 flex-col gap-1">
									<span className="flex items-center gap-2">
										<span className="truncate font-medium">{source.name}</span>
										<EnabledBadge
											enabled={source.enabled}
											on={copy.common.enabled}
											off={copy.common.disabled}
										/>
									</span>
									<span className="text-xs text-muted-foreground">
										{provider?.label ?? source.provider} ·{' '}
										{count(
											source.instruments,
											copy.sources.instrument.one,
											copy.sources.instrument.many,
										)}{' '}
										·{' '}
										{count(
											own.length,
											copy.sources.seriesCount.one,
											copy.sources.seriesCount.many,
										)}
										{health.attention > 0 && (
											<span className="text-warning">
												{' '}
												·{' '}
												{fill(copy.sources.attention, {
													count: health.attention,
												})}
											</span>
										)}
									</span>
								</div>
								<IconChevronRight
									aria-hidden="true"
									className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
								/>
								{lanes.length > 0 && (
									<ul
										aria-hidden="true"
										className="graticule col-span-full grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-5 gap-y-3 rounded-lg border bg-background/60 p-3"
									>
										{lanes.map((target) => (
											<Lane key={target.id} target={target} />
										))}
									</ul>
								)}
							</Link>
						</li>
					)
				})}
			</ul>
		</>
	)
}
