import { cn } from '$/cn'

import type { InstrumentBias } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { directionOf, signedPercent, stanceOf } from '../engine/bias-format'

const TICKS = [-1, -0.4, -0.15, 0, 0.15, 0.4, 1]

export const BiasDial = ({ bias }: { bias: InstrumentBias }) => {
	const direction = directionOf(bias.score)
	const position = ((bias.score + 1) / 2) * 100
	return (
		<section aria-label={fundamentalsCopy.stances[stanceOf(bias.score)]} className="px-3 pb-3">
			<div className="flex items-baseline justify-between">
				<span className="font-data text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
					{bias.pair.base}
					<span className="px-1 opacity-50">/</span>
					{bias.pair.quote}
				</span>
				<span
					className={cn(
						'text-xs font-medium',
						direction === 'up' && 'text-up',
						direction === 'down' && 'text-down',
						direction === 'flat' && 'text-muted-foreground',
					)}
				>
					{fundamentalsCopy.stances[stanceOf(bias.score)]}
				</span>
			</div>
			<p
				className={cn(
					'mt-1 font-data text-4xl leading-none font-semibold tabular-nums',
					direction === 'up' && 'text-up',
					direction === 'down' && 'text-down',
				)}
			>
				{signedPercent(bias.score)}
			</p>
			<div className="relative mt-3 h-5" aria-hidden>
				<div className="absolute inset-x-0 top-2 h-px bg-border" />
				<div className="absolute top-1.5 left-[30%] h-2 w-[40%] bg-muted" />
				{TICKS.map((tick) => (
					<span
						key={tick}
						className="absolute top-1 h-3 w-px bg-border"
						style={{ left: `${((tick + 1) / 2) * 100}%` }}
					/>
				))}
				<span
					className={cn(
						'absolute top-0 h-5 w-0.5 -translate-x-1/2 transition-[left] duration-300 ease-out',
						direction === 'up' && 'bg-up',
						direction === 'down' && 'bg-down',
						direction === 'flat' && 'bg-foreground',
					)}
					style={{ left: `${position}%` }}
				/>
			</div>
			<div className="flex justify-between font-data text-[10px] text-muted-foreground tabular-nums">
				<span>−100</span>
				<span>0</span>
				<span>+100</span>
			</div>
		</section>
	)
}
