import { cn } from '$/cn'

import type { JournalPosition } from '../api/journal-api'
import { journalCopy } from '../copy'
import { distancePercent, ladderOf, priceOf } from '../engine/position-live'
import { formatMoney, formatPrice, formatShare } from '../engine/format'

const copy = journalCopy.positions
const percent = (share: number): string => `${share * 100}%`

const Level = ({
	label,
	level,
	missing,
	away,
	outcome,
	end = false,
}: {
	label: string
	level: string | undefined
	missing: string
	away: string | undefined
	outcome: string | undefined
	end?: boolean
}) => (
	<div className={cn('flex min-w-0 flex-col', end && 'items-end text-right')}>
		{level === undefined ? (
			<span className="text-muted-foreground">{missing}</span>
		) : (
			<span>
				<span className="text-muted-foreground">{label} </span>
				<span className="font-data font-medium tabular-nums">{level}</span>
			</span>
		)}
		{away && <span className="text-muted-foreground">{away}</span>}
		{outcome && <span className="text-muted-foreground">{outcome}</span>}
	</div>
)

export const PositionLadder = ({ position }: { position: JournalPosition }) => {
	const ladder = ladderOf(position)
	const { stop, target, entryPrice, currency, stopResult, targetResult } = position
	const price = priceOf(position)
	const awayOf = (level: number | null) => {
		const share = distancePercent(position, level)
		return share === undefined ? undefined : copy.away(formatShare(share, 2))
	}
	const winning =
		price !== null && (price - entryPrice) * (position.side === 'long' ? 1 : -1) >= 0
	const from = ladder && ladder.price !== undefined ? Math.min(ladder.entry, ladder.price) : 0
	const width = ladder && ladder.price !== undefined ? Math.abs(ladder.price - ladder.entry) : 0
	return (
		<div className="flex min-w-0 flex-col gap-2 text-xs">
			{ladder && (
				<div aria-hidden="true" className="relative mx-1.5 h-3">
					<span className="absolute inset-x-0 top-1/2 h-px bg-border" />
					{ladder.stop !== undefined && (
						<span
							className="absolute top-0 h-3 w-0.5 -translate-x-1/2 rounded-full bg-down"
							style={{ left: percent(ladder.stop) }}
						/>
					)}
					{ladder.target !== undefined && (
						<span
							className="absolute top-0 h-3 w-0.5 -translate-x-1/2 rounded-full bg-up"
							style={{ left: percent(ladder.target) }}
						/>
					)}
					<span
						className={cn(
							'absolute top-1/2 h-0.5 -translate-y-1/2',
							winning ? 'bg-up' : 'bg-down',
						)}
						style={{ left: percent(from), width: percent(width) }}
					/>
					<span
						className="absolute top-0.5 h-2 w-px -translate-x-1/2 bg-foreground"
						style={{ left: percent(ladder.entry) }}
					/>
					{ladder.price !== undefined && (
						<span
							className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground transition-[left] duration-300 motion-reduce:transition-none"
							style={{ left: percent(ladder.price) }}
						/>
					)}
				</div>
			)}
			<div className="flex items-start justify-between gap-4">
				<Level
					label={copy.stop}
					level={stop === null ? undefined : formatPrice(stop, entryPrice)}
					missing={copy.noStopSet}
					away={awayOf(stop)}
					outcome={
						stopResult === null
							? undefined
							: stopResult >= 0
								? copy.locked(formatMoney(stopResult, currency))
								: copy.risk(formatMoney(-stopResult, currency))
					}
				/>
				<Level
					end
					label={copy.target}
					level={target === null ? undefined : formatPrice(target, entryPrice)}
					missing={copy.noTargetSet}
					away={awayOf(target)}
					outcome={
						targetResult === null || targetResult <= 0
							? undefined
							: copy.gain(formatMoney(targetResult, currency))
					}
				/>
			</div>
		</div>
	)
}
