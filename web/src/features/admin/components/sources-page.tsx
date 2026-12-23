import { IconChevronRight, IconPlus } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { ProviderLogo } from '@ui/provider-logo'

import { healthOf } from '../engine/collection'
import { formatBytes, sizeOf } from '../engine/storage'
import { useProviders, useSources, useTargets } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'

const AddSource = () => (
	<Button asChild size="sm">
		<Link to="/admin/sources/new">
			<IconPlus aria-hidden="true" />
			{copy.sources.add}
		</Link>
	</Button>
)

const cell = 'py-3 pr-6 text-sm tabular-nums'

export const SourcesPage = () => {
	const sources = useSources()
	const providers = useProviders()
	const targets = useTargets()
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
			{list.length > 0 && (
				<div className="relative overflow-x-auto">
					<table className="w-full min-w-[40rem] border-b">
						<caption className="sr-only">{copy.sources.title}</caption>
						<thead>
							<tr className="text-left text-xs text-muted-foreground">
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.sources.columns.source}
								</th>
								<th scope="col" className="pr-6 pb-2 font-normal">
									{copy.sources.columns.status}
								</th>
								<th scope="col" className="pr-6 pb-2 text-right font-normal">
									{copy.sources.columns.instruments}
								</th>
								<th scope="col" className="pr-6 pb-2 text-right font-normal">
									{copy.sources.columns.series}
								</th>
								<th scope="col" className="pr-6 pb-2 text-right font-normal">
									{copy.sources.columns.stored}
								</th>
								<th scope="col" className="w-8 pb-2">
									<span className="sr-only">{copy.common.open}</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{list.map((source) => {
								const provider = providers.data?.find(
									(item) => item.type === source.provider,
								)
								const own = (targets.data ?? []).filter(
									(item) => item.source === source.name,
								)
								const { attention } = healthOf(own)
								return (
									<tr
										key={source.id}
										className="group relative border-t hover:bg-accent/50"
									>
										<th scope="row" className="py-3 pr-6 text-left font-normal">
											<Link
												to="/admin/sources/$sourceId"
												params={{ sourceId: source.id }}
												className="flex items-center gap-3 rounded-sm outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring"
											>
												<ProviderLogo
													label={provider?.label ?? source.provider}
													logo={provider?.logo}
													className="size-7"
												/>
												<span className="flex flex-col">
													<span className="text-sm font-medium">
														{source.name}
													</span>
													<span className="text-xs text-muted-foreground">
														{provider?.label ?? source.provider}
													</span>
												</span>
											</Link>
										</th>
										<td className={cell}>
											{!source.enabled ? (
												<span className="text-muted-foreground">
													{copy.common.disabled}
												</span>
											) : (
												<span
													className={cn(attention > 0 && 'text-warning')}
												>
													{attention > 0
														? fill(copy.sources.attention, {
																count: attention,
															})
														: copy.sources.healthy}
												</span>
											)}
										</td>
										<td className={cn(cell, 'text-right')}>
											{source.instruments}
										</td>
										<td className={cn(cell, 'text-right')}>{own.length}</td>
										<td className={cn(cell, 'text-right')}>
											{formatBytes(sizeOf(own).bytes)}
										</td>
										<td className="py-3 text-right">
											<IconChevronRight
												aria-hidden="true"
												className="ml-auto size-4 text-muted-foreground"
											/>
										</td>
									</tr>
								)
							})}
						</tbody>
					</table>
				</div>
			)}
		</>
	)
}
