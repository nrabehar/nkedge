import { cn } from '$/cn'

import { signalsCopy as copy } from '../copy'
import { statusMix } from '../engine/status-mix'
import { TRACK_FILL } from '../engine/track-tone'

export const StatusStrip = ({ counts }: { counts: Readonly<Record<string, number>> }) => {
	const mix = statusMix(counts)
	if (mix.length === 0) {
		return <span className="text-xs text-muted-foreground">{copy.models.noTracks}</span>
	}
	return (
		<span className="flex flex-col gap-1.5">
			<span className="flex h-1 w-full gap-px overflow-hidden rounded-full">
				{mix.map((part) => (
					<span
						key={part.status}
						className={cn('h-full', TRACK_FILL[part.status])}
						style={{ flexGrow: part.share }}
					/>
				))}
			</span>
			<span className="flex flex-wrap gap-x-3 font-data text-[10px] text-muted-foreground tabular-nums">
				{mix.map((part) => (
					<span key={part.status}>
						<span className="text-foreground">{part.count}</span>{' '}
						{copy.statuses[part.status]}
					</span>
				))}
			</span>
		</span>
	)
}
