import type { Metrics } from '../api/schemas'
import { RANGE_PERIODS } from '../api/schemas'
import { marketsCopy } from '../copy'
import { priceText, sizeText } from '../engine/numbers'
import { LeanArrow } from './market-facts'

const copy = marketsCopy.detail
const AVERAGES = ['20', '50', '200'] as const

export const PricePlace = ({ metrics }: { metrics: Metrics }) => (
	<div className="flex flex-col gap-5">
		<p className="text-sm text-muted-foreground">{copy.whereHint}</p>
		<ul className="flex flex-col gap-4">
			{RANGE_PERIODS.map((period) => {
				const range = metrics.ranges[period]
				if (!range) return null
				const place = Math.min(1, Math.max(0, range.place)) * 100
				return (
					<li
						key={period}
						className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3"
					>
						<span className="text-sm font-medium">{marketsCopy.ranges[period]}</span>
						<span className="flex flex-col gap-1.5">
							<span
								aria-hidden="true"
								className="relative h-1.5 rounded-full bg-border"
							>
								<span
									className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground ring-2 ring-card"
									style={{ left: `${place}%` }}
								/>
							</span>
							<span className="flex justify-between font-data text-xs text-muted-foreground tabular-nums">
								<span>
									<span className="sr-only">{copy.low} </span>
									{priceText(range.low)}
								</span>
								<span>
									<span className="sr-only">{copy.high} </span>
									{priceText(range.high)}
								</span>
							</span>
						</span>
					</li>
				)
			})}
		</ul>
		<div className="flex flex-col gap-2 border-t pt-4">
			<h3 className="text-sm font-medium">{copy.averages}</h3>
			<ul className="flex flex-col gap-1.5 text-sm">
				{AVERAGES.map((days) => {
					const average = metrics.averages[days]
					if (!average) return null
					const above = average.distance >= 0
					return (
						<li key={days} className="flex items-center justify-between gap-3">
							<span className="text-muted-foreground">{copy.average(days)}</span>
							<span className="flex items-center gap-1">
								<LeanArrow lean={above ? 'up' : 'down'} />
								{above
									? copy.aboveBy(sizeText(average.distance))
									: copy.belowBy(sizeText(average.distance))}
							</span>
						</li>
					)
				})}
			</ul>
		</div>
	</div>
)
