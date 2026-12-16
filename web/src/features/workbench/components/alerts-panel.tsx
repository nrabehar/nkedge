import {
	IconBell,
	IconPencil,
	IconPlayerPause,
	IconPlayerPlay,
	IconPlus,
	IconRefresh,
	IconTrash,
	IconX,
} from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { toast } from '@ui/toast-manager'

import { notificationsAvailable, requestNotifications } from '../engine/alert-notify'
import { formatLevel } from '../engine/format'
import { compileCached } from '../engine/compile-cache'
import { RESOLUTIONS } from '../engine/resolutions'
import { findScript } from '../library/script-library'
import { useWorkbenchCopy } from '../locales'
import type { AlertLogEntry, AlertOptions, AlertRule } from '../state/alert-schema'
import type { UserScript } from '../state/workbench-state'

type Tab = 'rules' | 'log'

type AlertsPanelProps = {
	rules: readonly AlertRule[]
	log: readonly AlertLogEntry[]
	options: AlertOptions
	scripts: readonly UserScript[]
	onCreate: () => void
	onEdit: (rule: AlertRule) => void
	onToggle: (rule: AlertRule) => void
	onRestart: (rule: AlertRule) => void
	onRemove: (rule: AlertRule) => void
	onClearLog: () => void
	onOptions: (change: Partial<AlertOptions>) => void
	onClose: () => void
}

const stopped = (rule: AlertRule): boolean =>
	!rule.enabled && rule.trigger === 'once' && rule.fired > 0

const timeframeOf = (rule: AlertRule): string =>
	RESOLUTIONS.find((item) => item.code === rule.resolution)?.label ?? rule.resolution

const stamp = (milliseconds: number): string =>
	new Date(milliseconds).toLocaleString(undefined, {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	})

export const AlertsPanel = ({
	rules,
	log,
	options,
	scripts,
	onCreate,
	onEdit,
	onToggle,
	onRestart,
	onRemove,
	onClearLog,
	onOptions,
	onClose,
}: AlertsPanelProps) => {
	const { alerts: copy } = useWorkbenchCopy()
	const [tab, setTab] = useState<Tab>('rules')

	const summary = (rule: AlertRule): string => {
		const condition = rule.condition
		if (condition.kind === 'price')
			return copy.summary[condition.direction](formatLevel(condition.level))
		const entry = findScript(scripts, condition.scriptId)
		if (!entry) return copy.summary.missing
		const name = compileCached(entry.source).analysis.script.title || entry.name
		return copy.summary[condition.source](name, condition.title)
	}

	const toggleNotify = async (checked: boolean) => {
		if (!checked) {
			onOptions({ notify: false })
			return
		}
		if (await requestNotifications()) onOptions({ notify: true })
		else toast.error(copy.options.blocked)
	}

	return (
		<aside aria-label={copy.title} className="flex h-full w-80 shrink-0 flex-col border-l">
			<header className="flex items-center gap-1 border-b px-3 py-2">
				<h2 className="text-sm font-semibold">{copy.title}</h2>
				<div className="ml-auto flex items-center gap-1">
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={copy.create}
						onClick={onCreate}
					>
						<IconPlus />
					</Button>
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={copy.close}
						onClick={onClose}
					>
						<IconX />
					</Button>
				</div>
			</header>
			<div role="tablist" className="flex gap-1 border-b px-2 py-1.5">
				{(['rules', 'log'] as const).map((id) => (
					<button
						key={id}
						type="button"
						role="tab"
						aria-selected={tab === id}
						onClick={() => setTab(id)}
						className={cn(
							'cursor-pointer rounded-md px-2.5 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
							tab === id
								? 'bg-muted text-foreground'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						{copy.tabs[id]}
						{id === 'log' && log.length > 0 && (
							<span className="ml-1.5 text-xs text-muted-foreground">
								{log.length}
							</span>
						)}
					</button>
				))}
			</div>
			{tab === 'rules' ? (
				rules.length === 0 ? (
					<div className="flex flex-col items-center gap-3 p-6 text-center">
						<IconBell aria-hidden="true" className="size-8 text-muted-foreground" />
						<p className="text-sm text-muted-foreground">{copy.empty}</p>
						<Button size="sm" onClick={onCreate}>
							<IconPlus />
							{copy.create}
						</Button>
					</div>
				) : (
					<ul className="min-h-0 flex-1 overflow-y-auto">
						{rules.map((rule) => (
							<li
								key={rule.id}
								className={cn(
									'group border-b px-3 py-2',
									!rule.enabled && 'opacity-60',
								)}
							>
								<div className="flex items-center gap-2">
									<span className="min-w-0 flex-1 truncate text-sm font-medium">
										{rule.name}
									</span>
									<span className="font-mono text-xs text-muted-foreground">
										{rule.symbol} · {timeframeOf(rule)}
									</span>
								</div>
								<p className="truncate text-xs text-muted-foreground">
									{summary(rule)}
								</p>
								<div className="mt-1 flex items-center gap-1">
									<span className="flex-1 text-xs text-muted-foreground">
										{stopped(rule)
											? copy.status.stopped
											: rule.enabled
												? copy.status.active
												: copy.status.paused}
										{' · '}
										{rule.fired === 0 ? copy.never : copy.triggered(rule.fired)}
									</span>
									{stopped(rule) ? (
										<Button
											variant="ghost"
											size="icon-xs"
											aria-label={copy.restart}
											onClick={() => onRestart(rule)}
										>
											<IconRefresh />
										</Button>
									) : (
										<Button
											variant="ghost"
											size="icon-xs"
											aria-label={rule.enabled ? copy.disable : copy.enable}
											onClick={() => onToggle(rule)}
										>
											{rule.enabled ? (
												<IconPlayerPause />
											) : (
												<IconPlayerPlay />
											)}
										</Button>
									)}
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label={copy.edit}
										onClick={() => onEdit(rule)}
									>
										<IconPencil />
									</Button>
									<Button
										variant="ghost"
										size="icon-xs"
										aria-label={copy.remove}
										onClick={() => onRemove(rule)}
									>
										<IconTrash />
									</Button>
								</div>
							</li>
						))}
					</ul>
				)
			) : log.length === 0 ? (
				<p className="p-4 text-sm text-muted-foreground">{copy.emptyLog}</p>
			) : (
				<>
					<ul className="min-h-0 flex-1 overflow-y-auto">
						{log.map((entry) => (
							<li key={entry.id} className="border-b px-3 py-2">
								<div className="flex items-baseline gap-2">
									<span className="min-w-0 flex-1 truncate text-sm font-medium">
										{entry.name}
									</span>
									<span className="font-mono text-xs text-muted-foreground">
										{entry.symbol}
									</span>
								</div>
								<p className="text-xs">{entry.message}</p>
								<p className="text-xs text-muted-foreground">
									{stamp(entry.firedAt)}
								</p>
							</li>
						))}
					</ul>
					<div className="border-t p-2">
						<Button variant="ghost" size="sm" onClick={onClearLog}>
							<IconTrash />
							{copy.clearLog}
						</Button>
					</div>
				</>
			)}
			<footer className="mt-auto flex flex-col gap-1.5 border-t px-3 py-2">
				<label className="flex cursor-pointer items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={options.sound}
						onChange={(event) => onOptions({ sound: event.target.checked })}
						className="size-4 cursor-pointer accent-(--ring)"
					/>
					{copy.options.sound}
				</label>
				{notificationsAvailable() && (
					<label className="flex cursor-pointer items-center gap-2 text-sm">
						<input
							type="checkbox"
							checked={options.notify}
							onChange={(event) => void toggleNotify(event.target.checked)}
							className="size-4 cursor-pointer accent-(--ring)"
						/>
						{copy.options.notify}
					</label>
				)}
			</footer>
		</aside>
	)
}
