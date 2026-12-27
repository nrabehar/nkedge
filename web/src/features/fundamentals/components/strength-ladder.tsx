import { cn } from '$/cn'

import type { BiasBoard } from '../api/fundamentals-api'
import { signedPercent, strengthLadder } from '../engine/bias-format'

export const StrengthLadder = ({
	board,
	highlight,
}: {
	board: BiasBoard
	highlight: readonly string[]
}) => (
	<ul className="grid grid-cols-2 gap-x-4 gap-y-1 px-3 pb-3">
		{strengthLadder(board).map((row) => (
			<li
				key={row.subject}
				className={cn(
					'grid grid-cols-[2.5rem_1fr_2rem] items-center gap-1.5',
					!highlight.includes(row.subject) && 'opacity-70',
				)}
			>
				<span
					className={cn(
						'font-data text-[11px]',
						highlight.includes(row.subject) && 'font-semibold',
					)}
				>
					{row.subject}
				</span>
				<span className="relative h-1" aria-hidden>
					<span className="absolute inset-y-0 left-1/2 w-px bg-border" />
					<span
						className={cn(
							'absolute inset-y-0',
							row.score >= 0 ? 'left-1/2 bg-up/70' : 'right-1/2 bg-down/70',
						)}
						style={{ width: `${Math.min(1, Math.abs(row.score)) * 50}%` }}
					/>
				</span>
				<span className="text-right font-data text-[10px] tabular-nums">
					{signedPercent(row.score)}
				</span>
			</li>
		))}
	</ul>
)
