import { IconArrowRight, IconCheck, IconSearch } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'

import { cn } from '$/cn'
import { Input } from '@ui/input'

import { adminApi } from '../api/admin-api'
import type { AdminTarget } from '../api/admin-api'
import {
	countStates,
	filterTargets,
	formatLag,
	groupTargets,
	healthOf,
	needsAttention,
	TARGET_STATES,
} from '../engine/collection'
import type { TargetState } from '../engine/collection'
import { setupSteps } from '../engine/setup'
import { formatBytes, sizeOf } from '../engine/storage'
import type { SetupStepId } from '../engine/setup'
import {
	useAdminInstruments,
	useAdminMutation,
	useResolutionOrder,
	useResolutionSeconds,
	useSecrets,
	useSources,
	useStorage,
	useTargets,
} from '../hooks/use-admin'
import { useLibraryEntries } from '../hooks/use-library-admin'
import { adminCopy as copy, fill } from '../copy'
import { AdminHeader, AdminLoading, AdminNotice } from './admin-header'
import { InstrumentRow } from './channel'
import { Inspector } from './inspector'

type MonitorPageProps = {
	state: TargetState | undefined
	query: string
	selected: string | undefined
}

const STEP_LINK: Record<SetupStepId, '/admin/secrets' | '/admin/sources' | '/admin/library'> = {
	secrets: '/admin/secrets',
	source: '/admin/sources',
	instruments: '/admin/sources',
	collection: '/admin/sources',
	library: '/admin/library',
}

const segment =
	'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'

const segmentOn = 'bg-background text-foreground shadow-xs'

const Setup = () => {
	const secrets = useSecrets()
	const sources = useSources()
	const instruments = useAdminInstruments()
	const targets = useTargets()
	const entries = useLibraryEntries()
	const steps = setupSteps({
		secrets: secrets.data?.length ?? 0,
		sources: sources.data?.length ?? 0,
		instruments: instruments.data?.length ?? 0,
		targets: targets.data?.length ?? 0,
		scripts: entries.data?.length ?? 0,
	})
	const done = steps.filter((step) => step.done).length
	const loaded = [secrets, sources, instruments, targets, entries].every((item) => item.isSuccess)
	if (!loaded || done === steps.length) return null

	return (
		<section aria-labelledby="setup-heading" className="flex flex-col gap-3">
			<h2 id="setup-heading" className="flex items-baseline gap-3 text-sm font-semibold">
				{fill(copy.monitor.progress, { done, total: steps.length })}
			</h2>
			<ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
				{steps.map((step) => {
					const text = copy.monitor.steps[step.id]
					return (
						<li key={step.id}>
							<Link
								to={STEP_LINK[step.id]}
								className={cn(
									'group flex h-full flex-col gap-1 rounded-lg border p-3 outline-none hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring',
									step.done && 'border-dashed',
								)}
							>
								<span className="flex items-center justify-between gap-2 text-sm font-medium">
									<span
										className={cn(
											step.done && 'text-muted-foreground line-through',
										)}
									>
										{text.title}
									</span>
									{step.done ? (
										<IconCheck aria-hidden="true" className="size-4 text-up" />
									) : (
										<IconArrowRight
											aria-hidden="true"
											className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
										/>
									)}
									{step.done && (
										<span className="sr-only">({copy.monitor.done})</span>
									)}
								</span>
								<span className="text-xs text-muted-foreground">{text.hint}</span>
							</Link>
						</li>
					)
				})}
			</ol>
		</section>
	)
}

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
	const remove = useAdminMutation((id: string) => adminApi.deleteTarget(id), {
		success: () => copy.common.deleted,
	})

	const all = targets.data ?? []
	const states = countStates(all)
	const health = healthOf(all)
	const everyGroup = groupTargets(all, order)
	const columns = [
		...new Set(everyGroup.flatMap((group) => group.targets.map((target) => target.resolution))),
	].toSorted(
		(a, b) => (stepOf(a) ?? Number.MAX_SAFE_INTEGER) - (stepOf(b) ?? Number.MAX_SAFE_INTEGER),
	)
	const largest = Math.max(...everyGroup.map((group) => sizeOf(group.targets).bytes), 1)
	const sourceIds = new Map((sources.data ?? []).map((source) => [source.name, source.id]))
	const matching = new Set(filterTargets(all, state, '').map((target) => target.id))
	const groups = groupTargets(filterTargets(all, undefined, query), order).filter((group) =>
		group.targets.some((target) => matching.has(target.id)),
	)
	const current = all.find((target) => target.id === selected)
	const siblings = current
		? all
				.filter(
					(target) =>
						target.instrumentId === current.instrumentId && target.id !== current.id,
				)
				.toSorted((a, b) => order(a) - order(b))
		: []

	const setQuery = (value: string) =>
		void navigate({
			to: '/admin',
			search: (previous) => ({ ...previous, q: value === '' ? undefined : value }),
			replace: true,
		})

	const closeInspector = () =>
		void navigate({ to: '/admin', search: (previous) => ({ ...previous, series: undefined }) })

	return (
		<>
			<AdminHeader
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
					all.length > 0 && (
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

			{targets.isPending && <AdminLoading />}

			{targets.isSuccess && all.length === 0 && (
				<AdminNotice>
					<span className="block font-medium text-foreground">{copy.monitor.empty}</span>
					{copy.monitor.emptyHint}
				</AdminNotice>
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
						<AdminNotice>{copy.monitor.noMatch}</AdminNotice>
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

			<Setup />

			<Inspector
				target={current}
				siblings={siblings}
				all={all.toSorted((a, b) => order(a) - order(b))}
				storage={storage.data}
				sourceId={current ? sourceIds.get(current.source) : undefined}
				step={current ? stepOf(current.resolution) : undefined}
				busy={setEnabled.isPending}
				onClose={closeInspector}
				onToggle={(target: AdminTarget) =>
					setEnabled.mutate({ ids: [target.id], enabled: !target.enabled })
				}
				onDelete={(target: AdminTarget) =>
					remove.mutate(target.id, { onSuccess: closeInspector })
				}
			/>
		</>
	)
}
