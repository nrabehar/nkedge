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
	TARGET_STATES,
} from '../engine/collection'
import type { TargetState } from '../engine/collection'
import { setupSteps } from '../engine/setup'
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
import { AdminLoading, AdminNotice } from './admin-header'
import { InstrumentChannels } from './channel'
import { Inspector } from './inspector'
import { StateDot } from './state-badge'
import { StorageRibbon } from './storage-ribbon'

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

const chip =
	'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring'

const chipState = (active: boolean) =>
	active
		? 'border-foreground/40 bg-foreground text-background'
		: 'text-muted-foreground hover:border-foreground/30 hover:text-foreground'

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
	const live = all.filter((target) => target.state === 'ok').length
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
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="text-3xl font-semibold tracking-tight">{copy.monitor.title}</h1>
					<p className="text-sm text-muted-foreground">{copy.monitor.description}</p>
				</div>
				{all.length > 0 && (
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
				)}
			</header>

			{targets.isPending && <AdminLoading />}

			{targets.isSuccess && all.length === 0 && (
				<section
					aria-labelledby="no-signal"
					className="graticule relative flex h-56 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border text-center"
				>
					<span
						aria-hidden="true"
						className="absolute inset-x-0 top-1/2 h-px bg-muted-foreground/40"
					/>
					<h2
						id="no-signal"
						className="relative bg-background px-3 font-mono text-sm tracking-[0.2em] uppercase"
					>
						{copy.monitor.empty}
					</h2>
					<p className="relative bg-background px-3 text-sm text-muted-foreground">
						{copy.monitor.emptyHint}
					</p>
				</section>
			)}

			{storage.data && storage.data.bars > 0 && (
				<StorageRibbon
					groups={groupTargets(all, order)}
					storage={storage.data}
					query={query}
				/>
			)}

			{all.length > 0 && (
				<div className="flex flex-col gap-3">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<nav aria-label={copy.monitor.filter} className="flex flex-wrap gap-1.5">
							<Link
								to="/admin"
								search={(previous) => ({ ...previous, state: undefined })}
								aria-current={state === undefined ? 'page' : undefined}
								className={cn(chip, chipState(state === undefined))}
							>
								{copy.common.all}
								<span>{all.length}</span>
							</Link>
							{TARGET_STATES.filter((item) => states(item) > 0).map((item) => (
								<Link
									key={item}
									to="/admin"
									search={(previous) => ({ ...previous, state: item })}
									aria-current={state === item ? 'page' : undefined}
									className={cn(chip, chipState(state === item))}
								>
									<StateDot state={item} />
									{copy.monitor.states[item]}
									<span>{states(item)}</span>
								</Link>
							))}
						</nav>
						<p className="font-mono text-xs text-muted-foreground tabular-nums">
							{copy.monitor.readouts.slowest}{' '}
							<span
								className={cn(
									'text-foreground',
									health.attention > 0 && 'text-warning',
								)}
							>
								{health.maxLag === undefined || health.maxLag < 60
									? copy.monitor.allLive
									: formatLag(health.maxLag)}
							</span>
						</p>
					</div>

					{groups.length === 0 ? (
						<AdminNotice>{copy.monitor.noMatch}</AdminNotice>
					) : (
						<section
							aria-label={copy.monitor.readouts.label}
							className="graticule relative overflow-hidden rounded-2xl border"
						>
							{live > 0 && (
								<span
									aria-hidden="true"
									className="scope-sweep pointer-events-none absolute inset-y-0 left-0 w-40 bg-linear-to-r from-transparent via-up/[0.06] to-transparent"
								/>
							)}
							<ul className="relative divide-y">
								{groups.map((group) => (
									<InstrumentChannels
										key={group.instrumentId}
										group={group}
										selected={selected}
										matching={matching}
										stepOf={stepOf}
										sourceId={sourceIds.get(group.source)}
										busy={setEnabled.isPending}
										onToggleAll={(enabled) =>
											setEnabled.mutate({
												ids: group.targets.map((target) => target.id),
												enabled,
											})
										}
									/>
								))}
							</ul>
						</section>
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
