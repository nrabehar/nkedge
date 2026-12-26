import { cn } from '$/cn'

import { signalsCopy as copy } from '../copy'
import { formatPercent } from '../engine/signal-format'

const MIN_SHARE = 12

export const FoldBars = ({ folds }: { folds: readonly number[] }) => {
	const largest = Math.max(...folds.map((value) => Math.abs(value)), Number.EPSILON)
	const label = copy.tracks.periods(folds.map((value) => formatPercent(value)).join(', '))
	return (
		<span title={label} className="inline-flex">
			<span className="sr-only">{label}</span>
			<span aria-hidden="true" className="inline-flex h-6 items-stretch gap-0.5">
				{folds.map((value, index) => {
					const height = {
						height: `${Math.max(MIN_SHARE, (Math.abs(value) / largest) * 100)}%`,
					}
					return (
						<span key={index} className="flex w-1.5 flex-col">
							<span className="flex flex-1 items-end border-b border-border">
								{value > 0 && <span className="w-full bg-up" style={height} />}
							</span>
							<span className="flex flex-1 items-start">
								{value <= 0 && (
									<span
										className={cn(
											'w-full',
											value < 0 ? 'bg-down' : 'bg-muted-foreground/40',
										)}
										style={height}
									/>
								)}
							</span>
						</span>
					)
				})}
			</span>
		</span>
	)
}
