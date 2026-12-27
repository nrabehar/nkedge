import { cn } from '$/cn'

import type { Factor } from '../api/fundamentals-api'
import { fundamentalsCopy } from '../copy'
import { contributionRows, signedPercent } from '../engine/bias-format'

export const FactorLedger = ({
	contributions,
}: {
	contributions: Partial<Record<Factor, number>>
}) => {
	const rows = contributionRows(contributions)
	if (rows.length === 0) return null
	return (
		<ul className="flex flex-col gap-1.5 px-3 pb-3">
			{rows.map((row) => (
				<li
					key={row.factor}
					className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2"
				>
					<span className="truncate text-xs text-muted-foreground">
						{fundamentalsCopy.factors[row.factor]}
					</span>
					<span className="relative h-1.5" aria-hidden>
						<span className="absolute inset-y-0 left-1/2 w-px bg-border" />
						<span
							className={cn(
								'absolute inset-y-0',
								row.value >= 0 ? 'left-1/2 bg-up/70' : 'right-1/2 bg-down/70',
							)}
							style={{ width: `${row.share * 50}%` }}
						/>
					</span>
					<span className="text-right font-data text-[11px] tabular-nums">
						{signedPercent(row.value)}
					</span>
				</li>
			))}
		</ul>
	)
}
