import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { AdminTarget } from '../api/admin-api'
import { formatLag, needsAttention } from '../engine/collection'
import type { TargetGroup } from '../engine/collection'
import { cellId, fadeOf, formatChange, formatPrice, movementOf, pickMiddle } from '../engine/signal'
import { formatBytes, sizeOf } from '../engine/storage'
import { useSignal } from '../hooks/use-admin'
import { adminCopy as copy, fill } from '../copy'
import { STATE_TONE } from './state-tone'
import { Trace } from './trace'

const isBehind = (target: AdminTarget) => target.enabled && target.state === 'lagging'

const note = (target: AdminTarget) => {
	if (!target.enabled) return copy.monitor.states.disabled
	if (target.state === 'backfilling') return copy.monitor.states.backfilling
	return isBehind(target) ? fill(copy.monitor.behind, { lag: formatLag(target.lagSeconds) }) : ''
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

const Cell = ({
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
	const text = note(target)

	return (
		<Link
			id={cellId(target.id)}
			to="/admin"
			search={(previous) => ({ ...previous, series: selected ? undefined : target.id })}
			aria-current={selected ? 'true' : undefined}
			aria-label={cellLabel(target)}
			className={cn(
				'flex h-14 flex-col justify-center gap-1 rounded-md px-2 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
				selected && 'bg-accent ring-1 ring-foreground/20',
				dimmed && 'opacity-30 hover:opacity-100 focus-visible:opacity-100',
			)}
		>
			<Trace
				values={closes.isError ? [] : closes.data}
				tone={STATE_TONE[target.state]}
				fade={fadeOf(target.lagSeconds, step)}
				className="h-7 w-full"
			/>
			{text && (
				<span
					className={cn(
						'truncate text-[0.7rem] leading-none text-muted-foreground',
						needsAttention(target.state) && 'text-warning',
					)}
				>
					{text}
				</span>
			)}
		</Link>
	)
}

export const SeriesTrace = ({ target, className }: { target: AdminTarget; className?: string }) => {
	const closes = useSignal(target.id)
	return (
		<Trace
			values={closes.isError ? [] : closes.data}
			tone={STATE_TONE[target.state]}
			className={className}
		/>
	)
}

const Movement = ({ target }: { target: AdminTarget }) => {
	const closes = useSignal(target.id)
	const movement = closes.data ? movementOf(closes.data) : undefined
	if (!movement) return <span className="text-muted-foreground">—</span>
	return (
		<span className="flex flex-col items-end gap-0.5 tabular-nums">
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

export const InstrumentRow = ({
	group,
	columns,
	selected,
	matching,
	stepOf,
	sourceId,
	largest,
	busy,
	onToggleAll,
}: {
	group: TargetGroup
	columns: readonly string[]
	selected: string | undefined
	matching: ReadonlySet<string>
	stepOf: (resolution: string) => number | null | undefined
	sourceId: string | undefined
	largest: number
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
	const byResolution = new Map(group.targets.map((target) => [target.resolution, target]))
	const share = Math.min(size.bytes / (budget ?? largest), 1)

	return (
		<tr className="border-t align-middle">
			<th scope="row" className="py-2 pr-4 text-left font-normal">
				<span className="flex flex-col gap-0.5">
					<span className="font-mono text-sm font-medium">{group.symbol}</span>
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
				</span>
			</th>
			<td className="py-2 pr-4 text-right text-sm">
				{summary ? <Movement target={summary} /> : '—'}
			</td>
			<td className="w-44 py-2 pr-6 text-sm tabular-nums">
				{formatBytes(size.bytes)}
				{budget !== undefined && (
					<span className="text-muted-foreground">
						{' '}
						{fill(copy.monitor.ofBudget, { max: formatBytes(budget) })}
					</span>
				)}
				<span
					aria-hidden="true"
					className="mt-1.5 block h-1 w-full min-w-24 rounded-full bg-muted"
				>
					<span
						className={cn(
							'block h-full rounded-full',
							budget !== undefined && size.bytes > budget
								? 'bg-warning'
								: 'bg-foreground/50',
						)}
						style={{ width: `${share * 100}%` }}
					/>
				</span>
			</td>
			{columns.map((resolution) => {
				const target = byResolution.get(resolution)
				return (
					<td key={resolution} className="px-0.5 py-1">
						{target ? (
							<Cell
								target={target}
								selected={target.id === selected}
								dimmed={!matching.has(target.id)}
								step={stepOf(target.resolution) ?? undefined}
							/>
						) : null}
					</td>
				)
			})}
			<td className="py-2 pl-2 text-right">
				<Button
					variant="ghost"
					size="icon-sm"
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
				</Button>
			</td>
		</tr>
	)
}
