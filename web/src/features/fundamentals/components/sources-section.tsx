import {
	IconAdjustmentsHorizontal,
	IconDots,
	IconPencil,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlus,
	IconRefresh,
	IconTable,
} from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@ui/dropdown-menu'
import { PageLoading, PageSection } from '@ui/page-layout'
import { Status } from '@ui/status'

import { fundamentalsApi, type MacroSource } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { ageLabel } from '../engine/bias-format'
import { viewForSource } from '../engine/data-filters'
import { requestOf, runOutcome, type RunRequest } from '../engine/run-feedback'
import { useFundamentalsMutation, useSources } from '../hooks/use-fundamentals'
import { CollectionDialog } from './collection-dialog'
import { SourceDialog } from './source-dialog'

const copy = fundamentalsCopy.sources

const inLabel = (iso: string, now: number): string => {
	const minutes = Math.round((Date.parse(iso) - now) / 60_000)
	if (minutes <= 0) return 'now'
	if (minutes < 60) return `in ${minutes}m`
	return `in ${Math.round(minutes / 60)}h`
}

type SourceRowProps = {
	source: MacroSource
	now: number
	request: RunRequest | undefined
	onRun: () => void
	onSettled: () => void
	onEdit: () => void
}

const RunFeedback = ({ source, request }: { source: MacroSource; request: RunRequest }) => {
	const outcome = runOutcome(source, request)
	if (outcome.phase === 'waiting') return null
	return (
		<p
			aria-live="polite"
			className={outcome.ok ? 'text-xs text-foreground' : 'text-xs text-destructive'}
		>
			{outcome.ok
				? copy.fetched(fundamentalsCopy.storedText(outcome.added))
				: copy.failed(outcome.error ?? fundamentalsCopy.genericError)}
		</p>
	)
}

const Freshness = ({ source, now }: { source: MacroSource; now: number }) => {
	const health = source.health
	const age = health?.lastSuccessAt
		? copy.lastSuccess(ageLabel(health.lastSuccessAt, now))
		: copy.never
	if (source.status === 'running' || source.status === 'queued')
		return <Status level="busy">{fundamentalsCopy.statuses[source.status]}</Status>
	if (source.status === 'failing')
		return (
			<span className="flex flex-col gap-1">
				<Status level="critical">{copy.failed(health?.lastError ?? '')}</Status>
				<span className="text-xs text-muted-foreground">{age}</span>
			</span>
		)
	return (
		<span className="text-muted-foreground">
			{age}
			{source.status === 'healthy' &&
				health?.nextRunAt &&
				`, ${copy.nextRun(inLabel(health.nextRunAt, now))}`}
		</span>
	)
}

const SourceRow = ({ source, now, request, onRun, onSettled, onEdit }: SourceRowProps) => {
	const navigate = useNavigate()
	const toggle = useFundamentalsMutation((enabled: boolean) =>
		fundamentalsApi.updateSource(source.id, { enabled }),
	)
	const run = useFundamentalsMutation(() => fundamentalsApi.runSource(source.id))
	const waiting = request !== undefined && runOutcome(source, request).phase === 'waiting'
	const busy = waiting || run.isPending || source.status === 'running'
	const fetchNow = () => {
		onRun()
		run.mutate(undefined, { onError: onSettled })
	}

	return (
		<tr className="border-t align-top">
			<th scope="row" className="py-2.5 pr-6 text-left font-medium">
				{source.name}
			</th>
			<td className="py-2.5 pr-6">
				{busy && source.status !== 'running' ? (
					<Status level="busy">{copy.queued}</Status>
				) : (
					<Freshness source={source} now={now} />
				)}
				{request && !busy && <RunFeedback source={source} request={request} />}
			</td>
			<td className="hidden py-2.5 pr-6 text-muted-foreground tabular-nums sm:table-cell">
				{copy.stored(fundamentalsCopy.storedText(source.stored))}
			</td>
			<td className="py-1.5 text-right whitespace-nowrap">
				{source.status === 'failing' && (
					<Button
						variant="outline"
						size="sm"
						className="max-sm:hidden"
						disabled={busy}
						onClick={fetchNow}
					>
						<IconRefresh aria-hidden="true" />
						{copy.retry}
					</Button>
				)}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="icon-sm" aria-label={copy.more(source.name)}>
							<IconDots />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem disabled={!source.enabled || busy} onSelect={fetchNow}>
							<IconRefresh />
							{copy.run}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={onEdit}>
							<IconPencil />
							{copy.edit}
						</DropdownMenuItem>
						<DropdownMenuItem
							onSelect={() =>
								void navigate({
									to: '/admin/fundamentals',
									search: {
										tab: 'data',
										source: source.id,
										view: viewForSource(source.kind),
									},
								})
							}
						>
							<IconTable />
							{copy.viewData}
						</DropdownMenuItem>
						<DropdownMenuItem
							disabled={toggle.isPending}
							onSelect={() => toggle.mutate(!source.enabled)}
						>
							{source.enabled ? <IconPlayerPause /> : <IconPlayerPlay />}
							{source.enabled ? copy.pause : copy.resume}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</td>
		</tr>
	)
}

export const SourcesSection = () => {
	const [requests, setRequests] = useState<ReadonlyMap<string, RunRequest>>(new Map())
	const [editing, setEditing] = useState<{ source?: MacroSource }>()
	const [tuning, setTuning] = useState(false)
	const sources = useSources()
	const now = useNow(15_000)
	const list = sources.data ?? []
	const failing = list.filter((source) => source.status === 'failing')
	const groups = [
		{ key: 'attention', title: copy.attention, rows: failing, note: undefined },
		{
			key: 'running',
			title: copy.runningTitle,
			rows: list.filter((source) => source.enabled && source.status !== 'failing'),
			note: undefined,
		},
		{
			key: 'paused',
			title: copy.pausedTitle,
			rows: list.filter((source) => !source.enabled && source.status !== 'failing'),
			note: copy.pausedHint,
		},
	].filter((group) => group.rows.length > 0)
	const forget = (id: string) =>
		setRequests((current) => {
			const next = new Map(current)
			next.delete(id)
			return next
		})

	return (
		<div className="flex flex-col gap-8">
			{tuning && <CollectionDialog onClose={() => setTuning(false)} />}
			{editing && (
				<SourceDialog
					source={editing.source}
					takenNames={list
						.filter((source) => source.id !== editing.source?.id)
						.map((source) => source.name)}
					onClose={() => setEditing(undefined)}
				/>
			)}
			{sources.isPending && <PageLoading />}
			{sources.isError && <Status level="critical">{copy.loadFailed}</Status>}
			{list.length > 0 && (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<p className="text-lg tracking-tight">
						{failing.length === 0
							? copy.allFine(list.length)
							: copy.someFail(failing.length, list.length)}
					</p>
					<div className="flex flex-wrap gap-2">
						<Button size="sm" variant="outline" onClick={() => setTuning(true)}>
							<IconAdjustmentsHorizontal aria-hidden="true" />
							{copy.collection.open}
						</Button>
						<Button size="sm" onClick={() => setEditing({})}>
							<IconPlus aria-hidden="true" />
							{copy.add}
						</Button>
					</div>
				</div>
			)}
			{groups.map((group) => (
				<PageSection key={group.key} title={group.title}>
					{group.note && <p className="text-sm text-muted-foreground">{group.note}</p>}
					<div className="relative overflow-x-auto">
						<table className="w-full table-fixed sm:min-w-[44rem] border-b text-sm">
							<thead>
								<tr className="text-left text-xs text-muted-foreground">
									<th
										scope="col"
										className="w-[45%] pr-6 pb-2 font-normal sm:w-[28%]"
									>
										{copy.columns.source}
									</th>
									<th scope="col" className="pr-6 pb-2 font-normal">
										{copy.columns.updated}
									</th>
									<th
										scope="col"
										className="hidden w-[24%] pr-6 pb-2 font-normal sm:table-cell"
									>
										{copy.columns.stored}
									</th>
									<th scope="col" className="w-10 pb-2 sm:w-32">
										<span className="sr-only">{copy.columns.actions}</span>
									</th>
								</tr>
							</thead>
							<tbody>
								{group.rows.map((source) => (
									<SourceRow
										key={source.id}
										source={source}
										now={now}
										request={requests.get(source.id)}
										onRun={() =>
											setRequests((current) =>
												new Map(current).set(source.id, requestOf(source)),
											)
										}
										onSettled={() => forget(source.id)}
										onEdit={() => setEditing({ source })}
									/>
								))}
							</tbody>
						</table>
					</div>
				</PageSection>
			))}
		</div>
	)
}
