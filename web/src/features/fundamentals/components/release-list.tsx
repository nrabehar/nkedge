import { formatDecimal } from '$/format-decimal'
import { cn } from '$/cn'

import type { MacroEvent } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'

const timeOf = (iso: string): string =>
	new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

const value = (number: number | null): string =>
	number === null ? '—' : formatDecimal(String(number), { maximumFractionDigits: 3 })

export const ReleaseList = ({ events, now }: { events: MacroEvent[]; now: number }) => {
	const copy = fundamentalsCopy.panel
	const unique = events.filter(
		(event, index) =>
			events.findIndex(
				(other) =>
					other.subject === event.subject &&
					other.scheduledAt === event.scheduledAt &&
					other.title === event.title,
			) === index,
	)
	if (unique.length === 0) {
		return <p className="px-3 pb-3 text-xs text-muted-foreground">{copy.noReleases}</p>
	}
	return (
		<ol className="flex flex-col divide-y px-3 pb-3">
			{unique.slice(0, 12).map((event) => {
				const past = Date.parse(event.scheduledAt) <= now
				return (
					<li
						key={event.id}
						className={cn('flex flex-col gap-0.5 py-1.5', past && 'opacity-60')}
					>
						<div className="flex items-center gap-2">
							<span className="font-data text-[11px] tabular-nums">
								{timeOf(event.scheduledAt)}
							</span>
							<span className="font-data text-[10px] text-muted-foreground">
								{event.subject}
							</span>
							<span
								aria-label={`impact ${event.importance}`}
								className={cn(
									'size-1.5 rounded-full',
									event.importance >= 3 ? 'bg-warning' : 'bg-muted-foreground/50',
								)}
							/>
							<span className="min-w-0 flex-1 truncate text-xs">{event.title}</span>
						</div>
						<div className="flex gap-3 pl-12 font-data text-[10px] text-muted-foreground tabular-nums">
							<span>
								{copy.actual}{' '}
								<span className="text-foreground">{value(event.actual)}</span>
							</span>
							<span>
								{copy.forecast} {value(event.forecast)}
							</span>
							<span>
								{copy.previous} {value(event.previous)}
							</span>
						</div>
					</li>
				)
			})}
		</ol>
	)
}
