import { cn } from '$/cn'

import { workbenchCopy } from '../../copy'
import { newsVerdict } from '../../engine/chart-news'
import type { NewsEvent } from '../../engine/chart-news'

const figure = (value: number, unit: string | null): string =>
	unit === '%' ? `${String(value)}%` : [String(value), unit].filter(Boolean).join(' ')

export const NewsList = ({ events, now }: { events: readonly NewsEvent[]; now: number }) => {
	const copy = workbenchCopy.news
	return (
		<ul className="divide-y">
			{events.map((event) => {
				const figures = [
					[copy.actual, event.actual],
					[copy.forecast, event.forecast],
					[copy.previous, event.previous],
				] as const
				return (
					<li key={event.id} className="flex flex-col gap-1 px-3 py-2">
						<p className="flex items-baseline gap-2">
							<span className="font-data text-xs text-muted-foreground">
								{event.subject}
							</span>
							<span className="font-medium text-pretty">{event.title}</span>
						</p>
						<p
							className={cn(
								'text-xs',
								event.actual === null ? 'text-muted-foreground' : 'text-foreground',
							)}
						>
							{copy.verdicts[newsVerdict(event, now)]}
						</p>
						<dl className="flex flex-wrap gap-x-3 text-xs">
							{figures.map(([label, value]) =>
								value === null ? null : (
									<div key={label} className="flex gap-1">
										<dt className="text-muted-foreground">{label}</dt>
										<dd className="font-data tabular-nums">
											{figure(value, event.unit)}
										</dd>
									</div>
								),
							)}
						</dl>
					</li>
				)
			})}
		</ul>
	)
}
