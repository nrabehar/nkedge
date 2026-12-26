import { cn } from '$/cn'

import type { Signal } from '../api/signals-api'
import { signalsCopy as copy } from '../copy'
import { riskLadder } from '../engine/risk-ladder'
import { formatLevel } from '../engine/signal-format'

const at = (share: number) => ({ left: `${share * 100}%` })

export const RiskLadderBar = ({ signal }: { signal: Signal }) => {
	const ladder = riskLadder(signal)
	if (!ladder) return null
	const entry = signal.entryPrice ?? signal.orderPrice
	const resting = signal.entryPrice === null
	const loss = ladder.stop ?? ladder.entry
	const gain = ladder.target ?? ladder.entry
	return (
		<span
			title={copy.panel.ladder(
				formatLevel(signal.stop, entry),
				formatLevel(entry),
				formatLevel(signal.target, entry),
			)}
			className="flex flex-col gap-1"
		>
			<span aria-hidden="true" className="relative block h-1.5">
				<span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
				<span
					className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-down/70"
					style={{ left: `${loss * 100}%`, width: `${(ladder.entry - loss) * 100}%` }}
				/>
				<span
					className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-up/70"
					style={{
						left: `${ladder.entry * 100}%`,
						width: `${(gain - ladder.entry) * 100}%`,
					}}
				/>
				<span
					className={cn(
						'absolute top-0 h-1.5 w-px -translate-x-1/2',
						resting ? 'bg-muted-foreground' : 'bg-foreground',
					)}
					style={at(ladder.entry)}
				/>
				{ladder.exit !== undefined && (
					<span
						className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background bg-foreground"
						style={at(ladder.exit)}
					/>
				)}
			</span>
			<span className="flex justify-between font-data text-[10px] text-muted-foreground tabular-nums">
				<span className="text-down/90">
					<span className="sr-only">{copy.panel.stop} </span>
					{formatLevel(signal.stop, entry)}
				</span>
				<span className={resting ? 'italic' : 'text-foreground'}>
					<span className="sr-only">
						{resting ? copy.panel.order : copy.panel.entry}{' '}
					</span>
					{formatLevel(entry)}
				</span>
				<span className="text-up/90">
					<span className="sr-only">{copy.panel.target} </span>
					{formatLevel(signal.target, entry)}
				</span>
			</span>
		</span>
	)
}
