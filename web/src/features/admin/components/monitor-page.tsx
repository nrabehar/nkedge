import { IconSearch } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'

import { cn } from '$/cn'
import { showsFilters } from '$/listing'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { Input } from '@ui/input'
import { Status } from '@ui/status'

import { adminApi } from '../api/admin-api'
import {
	columnOrder,
	countStates,
	filterTargets,
	formatLag,
	groupTargets,
	healthOf,
	needsAttention,
	TARGET_STATES,
} from '../engine/collection'
import type { TargetState } from '../engine/collection'
import { silenceOf } from '../engine/market'
import { formatBytes, sizeOf } from '../engine/storage'
import {
	useAdminMutation,
	useResolutionOrder,
	useResolutionSeconds,
	useSources,
	useStorage,
	useTargets,
} from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { InstrumentRow } from './channel'
import { ServerPanel, ServerWarning } from './server-panel'
import { SeriesInspector } from './series-inspector'

type MonitorPageProps = {
	state: TargetState | undefined
	query: string
	selected: string | undefined
}

const segment =
	'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'

const segmentOn = 'bg-background text-foreground shadow-xs'

export const MonitorPage = ({ state, query, selected }: MonitorPageProps) => {
	const navigate = useNavigate()
	const targets = useTargets()
	const sources = useSources()
	const order = useResolutionOrder()
	const stepOf = useResolutionSeconds()
	const storage = useStorage()

	const setEnabled = useAdminMutation(
		(args: { ids: string[]; enabled: boolean }) =>
			adminApi.updateTargets(args.ids, { enabled: args.enabled }),
		{ success: () => copy.common.updated },
	)

	const all = targets.data ?? []
	const states = countStates(all)
	const health = healthOf(all)
	const silence = silenceOf(all, useNow(60_000))
	const everyGroup = groupTargets(all, order)
	const columns = [
		...new Set(everyGroup.flatMap((group) => group.targets.map((target) => target.resolution))),
	].toSorted((a, b) => columnOrder(stepOf(a)) - columnOrder(stepOf(b)))
	const largest = Math.max(...everyGroup.map((group) => sizeOf(group.targets).bytes), 1)
	const sourceIds = new Map((sources.data ?? []).map((source) => [source.name, source.id]))
	const matching = new Set(filterTargets(all, state, '').map((target) => target.id))
	const groups = groupTargets(filterTargets(all, undefined, query), order).filter((group) =>
		group.targets.some((target) => matching.has(target.id)),
	)

	const setQuery = (value: string) =>
		void navigate({
			to: '/admin',
			search: (previous) => ({ ...previous, q: value === '' ? undefined : value }),
			replace: true,
		})

	return (
		<>
			<PageHeader
				title={copy.monitor.title}
				description={copy.monitor.description}
				meta={
					all.length > 0 && (
						<>
							<span>
								{fill(copy.monitor.meta.series, {
									live: states('ok'),
									total: all.length,
								})}
							</span>
							{storage.data && (
								<span>
									{fill(copy.system.stored, {
										bytes: formatBytes(storage.data.bytes),
									})}
								</span>
							)}
							<span className={cn(health.attention > 0 && 'text-warning')}>
								{health.maxLag === undefined || health.maxLag < 60
									? copy.monitor.meta.current
									: fill(copy.monitor.meta.slowest, {
											lag: formatLag(health.maxLag),
										})}
							</span>
						</>
					)
				}
				actions={
					showsFilters(everyGroup.length, query !== '') && (
						<label className="relative w-full sm:w-64">
							<span className="sr-only">{copy.common.search}</span>
							<IconSearch
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								type="search"
								className="pl-8"
								placeholder={copy.monitor.search}
								value={query}
								onChange={(event) => setQuery(event.target.value)}
							/>
						</label>
					)
				}
			/>

			<ServerWarning />
			{targets.isPending && <PageLoading />}
			{silence !== undefined && (
				<div
					role="alert"
					className="rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4"
				>
					<Status level="critical" className="font-medium">
						{fill(copy.system.stopped, { time: formatLag(silence) })}
					</Status>
					<p className="mt-1 pl-5 text-sm text-muted-foreground">
						{copy.system.stoppedHint}
					</p>
				</div>
			)}

			{targets.isSuccess && all.length === 0 && (
				<PageNotice
					title={copy.monitor.empty}
					action={
						<Button asChild size="sm">
							<Link to="/admin/sources">{copy.monitor.emptyAction}</Link>
						</Button>
					}
				>
					{copy.monitor.emptyHint}
				</PageNotice>
			)}

			{all.length > 0 && (
				<div className="flex flex-col gap-4">
					<nav
						aria-label={copy.monitor.filter}
						className="flex w-fit flex-wrap gap-0.5 rounded-lg bg-muted p-0.5"
					>
						<Link
							to="/admin"
							search={(previous) => ({ ...previous, state: undefined })}
							aria-current={state === undefined ? 'page' : undefined}
							className={cn(segment, state === undefined && segmentOn)}
						>
							{copy.common.all}
							<span className="text-muted-foreground tabular-nums">{all.length}</span>
						</Link>
						{TARGET_STATES.filter((item) => states(item) > 0).map((item) => (
							<Link
								key={item}
								to="/admin"
								search={(previous) => ({ ...previous, state: item })}
								aria-current={state === item ? 'page' : undefined}
								className={cn(segment, state === item && segmentOn)}
							>
								{copy.monitor.states[item]}
								<span
									className={cn(
										'tabular-nums',
										needsAttention(item)
											? 'text-warning'
											: 'text-muted-foreground',
									)}
								>
									{states(item)}
								</span>
							</Link>
						))}
					</nav>

					{groups.length === 0 ? (
						<PageNotice>{copy.monitor.noMatch}</PageNotice>
					) : (
						<div className="relative overflow-x-auto">
							<table className="w-full min-w-[56rem] border-b">
								<caption className="sr-only">{copy.monitor.caption}</caption>
								<thead>
									<tr className="text-left text-xs text-muted-foreground">
										<th scope="col" className="pr-4 pb-2 font-normal">
											{copy.monitor.columns.instrument}
										</th>
										<th
											scope="col"
											className="pr-4 pb-2 text-right font-normal"
										>
											{copy.monitor.columns.last}
										</th>
										<th scope="col" className="pr-6 pb-2 font-normal">
											{copy.monitor.columns.stored}
										</th>
										{columns.map((resolution) => (
											<th
												key={resolution}
												scope="col"
												className="px-2.5 pb-2 font-mono font-normal"
											>
												{resolution}
											</th>
										))}
										<th scope="col" className="pb-2">
											<span className="sr-only">{copy.common.actions}</span>
										</th>
									</tr>
								</thead>
								<tbody>
									{groups.map((group) => (
										<InstrumentRow
											key={group.instrumentId}
											group={group}
											columns={columns}
											selected={selected}
											matching={matching}
											stepOf={stepOf}
											sourceId={sourceIds.get(group.source)}
											largest={largest}
											busy={setEnabled.isPending}
											onToggleAll={(enabled) =>
												setEnabled.mutate({
													ids: group.targets.map((target) => target.id),
													enabled,
												})
											}
										/>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>
			)}

			<ServerPanel />

			<SeriesInspector selected={selected} />
		</>
	)
}
