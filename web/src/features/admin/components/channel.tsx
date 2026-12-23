import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { AdminTarget } from '../api/admin-api'
import { formatLag, needsAttention } from '../engine/collection'
import type { TargetGroup } from '../engine/collection'
import { cellId, fadeOf, formatChange, formatPrice, movementOf, pickMiddle } from '../engine/signal'
import { formatBars, formatBytes, sizeOf } from '../engine/storage'
import { useSignal } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { STATE_TONE } from './state-tone'
import { Trace } from './trace'

const isBehind = (target: AdminTarget) => target.enabled && (target.lagSeconds ?? 0) >= 60

const lagText = (target: AdminTarget) => {
	if (!target.enabled) return copy.monitor.states.disabled
	return isBehind(target) ? formatLag(target.lagSeconds) : ''
}

const cellLabel = (target: AdminTarget) => {
	const name = fill(copy.monitor.cell, {
		symbol: target.symbol,
		resolution: target.resolution,
		state: copy.monitor.states[target.state],
	})
	return isBehind(target)
		? `${name}, ${fill(copy.monitor.behind, { lag: formatLag(target.lagSeconds) })}`
		: name
}

const ChannelCell = ({
	target,
	selected,
	dimmed,
	step,
}: {
	target: AdminTarget
	selected: boolean
	dimmed: boolean
	step: number | undefined
}) => {
	const closes = useSignal(target.id)
	const attention = needsAttention(target.state)

	return (
		<Link
			id={cellId(target.id)}
			to="/admin"
			search={(previous) => ({ ...previous, series: selected ? undefined : target.id })}
			aria-current={selected ? 'true' : undefined}
			aria-label={cellLabel(target)}
			className={cn(
				'group flex min-h-20 flex-col gap-2 rounded-lg border bg-background/70 p-2.5 backdrop-blur-[2px] transition-[border-color,background-color,opacity,translate] duration-150 outline-none hover:-translate-y-px hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 motion-reduce:hover:translate-y-0',
				attention && 'border-warning/50',
				target.state === 'disabled' && 'border-dashed bg-transparent',
				selected && 'border-foreground/70 bg-card',
				dimmed && 'opacity-30 hover:opacity-100 focus-visible:opacity-100',
			)}
		>
			<span className="flex items-baseline justify-between gap-2 font-mono text-[0.7rem] tabular-nums">
				<span className="font-semibold text-foreground">{target.resolution}</span>
				<span
					className={cn(
						attention ? 'text-warning' : 'text-muted-foreground',
						target.state === 'backfilling' && 'text-info',
					)}
				>
					{lagText(target)}
				</span>
			</span>
			<Trace
				values={closes.isError ? [] : closes.data}
				tone={STATE_TONE[target.state]}
				live={target.state === 'ok'}
				fade={fadeOf(target.lagSeconds, step)}
				className="h-9"
			/>
		</Link>
	)
}

export const SeriesTrace = ({ target, className }: { target: AdminTarget; className?: string }) => {
	const closes = useSignal(target.id)
	return (
		<Trace
			values={closes.isError ? [] : closes.data}
			tone={STATE_TONE[target.state]}
			live={target.state === 'ok'}
			className={className}
		/>
	)
}

const Movement = ({ target }: { target: AdminTarget }) => {
	const closes = useSignal(target.id)
	const movement = closes.data ? movementOf(closes.data) : undefined
	if (!movement) return <span className="h-5" />
	return (
		<span className="flex items-baseline gap-2 font-mono text-sm tabular-nums">
			<span>{formatPrice(movement.last)}</span>
			<span
				className={cn(
					'text-xs',
					movement.ratio > 0 && 'text-up',
					movement.ratio < 0 && 'text-down',
					movement.ratio === 0 && 'text-muted-foreground',
				)}
			>
				{formatChange(movement.ratio)}
				<span className="sr-only"> ({target.resolution})</span>
			</span>
		</span>
	)
}

export const InstrumentChannels = ({
	group,
	selected,
	matching,
	stepOf,
	sourceId,
	busy,
	onToggleAll,
}: {
	group: TargetGroup
	selected: string | undefined
	matching: ReadonlySet<string>
	stepOf: (resolution: string) => number | undefined
	sourceId: string | undefined
	busy: boolean
	onToggleAll: (enabled: boolean) => void
}) => {
	const running = group.targets.some((target) => target.enabled)
	const summary = pickMiddle(group.targets)
	const size = sizeOf(group.targets)
	const budget = group.targets[0]?.budgetBytes ?? undefined
	const toggleLabel = fill(running ? copy.monitor.pauseAll : copy.monitor.resumeAll, {
		symbol: group.symbol,
	})
	const headingId = `instrument-${group.instrumentId}`

	return (
		<li
			aria-labelledby={headingId}
			className="grid gap-3 px-4 py-4 sm:px-5 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-5"
		>
			<div className="flex items-start justify-between gap-3 md:flex-col md:justify-start">
				<div className="flex min-w-0 flex-col gap-1">
					<h2
						id={headingId}
						className="font-mono text-lg leading-none font-semibold tracking-tight"
					>
						{group.symbol}
					</h2>
					{sourceId ? (
						<Link
							to="/admin/sources/$sourceId"
							params={{ sourceId }}
							className="w-fit rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						>
							{group.source}
						</Link>
					) : (
						<span className="text-xs text-muted-foreground">{group.source}</span>
					)}
					{summary && <Movement target={summary} />}
					{size.bars > 0 && (
						<span className="font-mono text-[0.7rem] text-muted-foreground tabular-nums">
							{budget === undefined
								? fill(copy.monitor.size, {
										bytes: formatBytes(size.bytes),
										bars: formatBars(size.bars),
									})
								: fill(copy.monitor.sizeOfBudget, {
										bytes: formatBytes(size.bytes),
										max: formatBytes(budget),
										bars: formatBars(size.bars),
									})}
						</span>
					)}
				</div>
				<Button
					variant="ghost"
					size="sm"
					className="-ml-2 text-muted-foreground"
					disabled={busy}
					aria-label={toggleLabel}
					title={toggleLabel}
					onClick={() => onToggleAll(!running)}
				>
					{running ? (
						<IconPlayerPause aria-hidden="true" />
					) : (
						<IconPlayerPlay aria-hidden="true" />
					)}
					<span className="md:hidden lg:inline">
						{running ? copy.monitor.inspector.pause : copy.monitor.inspector.resume}
					</span>
				</Button>
			</div>
			<ul className="grid grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] gap-2">
				{group.targets.map((target) => (
					<li key={target.id}>
						<ChannelCell
							target={target}
							selected={target.id === selected}
							dimmed={!matching.has(target.id)}
							step={stepOf(target.resolution)}
						/>
					</li>
				))}
			</ul>
		</li>
	)
}
