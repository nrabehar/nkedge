import { useEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { Status, type StatusLevel } from '@ui/status'
import { useCan } from '#/auth'

import { operationsApi, type OperationsView, type ServiceView } from '../api/operations-api'
import { fill } from '../copy'
import {
	describeProblem,
	formatSpan,
	isBackingUp,
	lastGood,
	secondsSince,
	serviceName,
} from '../engine/operations'
import { formatBytes } from '../engine/storage'
import { useAdminMutation, useOperations } from '../hooks/use-admin'
import { operationsCopy as copy } from '../operations-copy'
import { BackupHistory } from './backup-history'
import { ServerSettingsDialog } from './server-settings-dialog'
import { WorkspaceSettingsDialog } from './workspace-settings-dialog'

const LEVEL: Record<ServiceView['state'], StatusLevel> = {
	running: 'success',
	silent: 'critical',
	absent: 'off',
}

const Line = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
	<div className="flex items-baseline justify-between gap-4 py-1.5">
		<dt className="text-muted-foreground">{label}</dt>
		<dd className="text-right tabular-nums">{children}</dd>
	</div>
)

const Services = ({ services, now }: { services: readonly ServiceView[]; now: number }) => (
	<dl className="flex flex-col divide-y text-sm">
		{services.map((service) => (
			<Line key={service.name} label={serviceName(service.name)}>
				<Status level={LEVEL[service.state]}>
					{copy.states[service.state]}{' '}
					{service.state === 'running' &&
						fill(copy.upFor, {
							time: formatSpan(secondsSince(service.startedAt, now)),
						})}
					{service.state === 'silent' &&
						fill(copy.lastSeen, {
							time: formatSpan(secondsSince(service.seenAt, now)),
						})}
				</Status>
			</Line>
		))}
	</dl>
)

const DiskBar = ({
	storage,
	warning,
}: {
	storage: OperationsView['storage']
	warning: boolean
}) => {
	const used = (1 - storage.diskFreeBytes / storage.diskBytes) * 100
	return (
		<div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-muted">
			<div
				className={cn('h-full', warning ? 'bg-warning' : 'bg-foreground/50')}
				style={{ width: `${used}%` }}
			/>
		</div>
	)
}

const nextText = (view: OperationsView, now: number): string => {
	if (view.nextBackupAt === null) return copy.backupsOff
	const seconds = (Date.parse(view.nextBackupAt) - now) / 1000
	return seconds < 60 ? copy.soon : `in ${formatSpan(seconds)}`
}

const ServerFacts = ({ view, now }: { view: OperationsView; now: number }) => {
	const { storage, backups } = view
	const good = lastGood(backups)
	return (
		<dl className="flex flex-col divide-y text-sm">
			<Line label={copy.disk}>
				{fill(copy.diskFree, {
					free: formatBytes(storage.diskFreeBytes),
					total: formatBytes(storage.diskBytes),
				})}
			</Line>
			<Line label={copy.database}>{formatBytes(storage.databaseBytes)}</Line>
			<Line label={copy.lastBackup}>
				{good?.finishedAt
					? `${formatSpan(secondsSince(good.finishedAt, now))} ago, ${formatBytes(good.bytes ?? 0)}`
					: copy.noBackup}
			</Line>
			<Line label={copy.nextBackup}>
				{isBackingUp(backups) ? copy.running : nextText(view, now)}
			</Line>
		</dl>
	)
}

const problemsOf = (view: OperationsView, now: number) =>
	view.problems.flatMap((problem) => {
		const text = describeProblem(problem, view, now)
		return text ? [{ ...text, key: `${problem.code}:${problem.subject}` }] : []
	})

export const ServerWarning = () => {
	const view = useOperations().data
	const now = useNow(15_000)
	const [first, ...others] = view ? problemsOf(view, now) : []
	if (!first) return null
	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
			<Status level="warning" className="font-medium">
				{first.title}
				{others.length > 0 && ` ${fill(copy.andMore, { count: others.length })}`}
			</Status>
			<Button asChild size="sm" variant="outline">
				<a href="#server">{copy.see}</a>
			</Button>
		</div>
	)
}

export const ServerPanel = () => {
	const title = useRef<HTMLHeadingElement>(null)
	const operations = useOperations()
	const owner = useCan('administer_platform')
	const now = useNow(15_000)
	const [dialog, setDialog] = useState<'settings' | 'history' | 'work'>()
	const backUp = useAdminMutation(() => operationsApi.backUp(), {
		success: () => copy.backupStarted,
	})
	const view = operations.data
	const ready = view !== undefined
	useEffect(() => {
		if (ready && location.hash === '#server') title.current?.scrollIntoView()
	}, [ready])
	if (!view) return null

	const problems = problemsOf(view, now)
	const canBackUp = view.services.some(
		(service) => service.name === 'backup' && service.state === 'running',
	)

	return (
		<section aria-labelledby="server" className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2
					ref={title}
					id="server"
					className="scroll-mt-20 text-lg font-semibold tracking-tight"
				>
					{copy.title}
				</h2>
				<div className="flex flex-wrap items-center gap-2">
					<Button size="sm" variant="ghost" onClick={() => setDialog('history')}>
						{copy.history}
					</Button>
					{owner && (
						<>
							<Button size="sm" variant="ghost" onClick={() => setDialog('settings')}>
								{copy.settings.open}
							</Button>
							<Button size="sm" variant="ghost" onClick={() => setDialog('work')}>
								{copy.savedWork.open}
							</Button>
							{canBackUp && (
								<Button
									size="sm"
									variant="outline"
									disabled={backUp.isPending || isBackingUp(view.backups)}
									onClick={() => backUp.mutate(undefined)}
								>
									{isBackingUp(view.backups) ? copy.running : copy.backUpNow}
								</Button>
							)}
						</>
					)}
				</div>
			</div>
			{problems.length > 0 && (
				<ul className="flex flex-col gap-2">
					{problems.map((problem) => (
						<li key={problem.key} className="text-sm">
							<Status level="warning" className="font-medium">
								{problem.title}
							</Status>
							<p className="pl-5 text-muted-foreground">{problem.hint}</p>
						</li>
					))}
				</ul>
			)}
			<div className="grid gap-x-12 gap-y-4 lg:grid-cols-2">
				<Services services={view.services} now={now} />
				<div className="flex flex-col gap-2">
					<ServerFacts view={view} now={now} />
					<DiskBar
						storage={view.storage}
						warning={view.problems.some((problem) => problem.code === 'disk_low')}
					/>
				</div>
			</div>
			{dialog === 'settings' && (
				<ServerSettingsDialog saved={view.settings} onClose={() => setDialog(undefined)} />
			)}
			{dialog === 'work' && <WorkspaceSettingsDialog onClose={() => setDialog(undefined)} />}
			{dialog === 'history' && (
				<BackupHistory backups={view.backups} onClose={() => setDialog(undefined)} />
			)}
		</section>
	)
}
