import { cn } from '$/cn'
import { Segmented } from '@ui/segmented'

import { PERIODS, type Comparison, type Period } from '../api/schemas'
import { marketsCopy } from '../copy'
import { percentText } from '../engine/numbers'
import { placeOf } from '../engine/words'

const copy = marketsCopy.compare

export const StrengthChart = ({
	strength,
	period,
	onPeriod,
}: {
	strength: Comparison['strength']
	period: Period
	onPeriod: (period: Period) => void
}) => {
	const rows = strength.periods[period]
	const largest = Math.max(...rows.map(({ value }) => Math.abs(value)), Number.EPSILON)
	const thin = rows.some(({ pairs }) => pairs === 1)
	if (strength.currencies < strength.needed)
		return (
			<p className="text-muted-foreground">
				{copy.strengthMissing(strength.needed, strength.currencies)}
			</p>
		)
	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<p className="max-w-2xl text-sm text-pretty text-muted-foreground">
					{copy.strengthHint}
				</p>
				<div className="no-scrollbar max-w-full overflow-x-auto">
					<Segmented
						label={marketsCopy.period}
						value={period}
						options={PERIODS.map((value) => ({
							value,
							label: marketsCopy.periods[value],
						}))}
						onChange={onPeriod}
						className="min-w-max"
					/>
				</div>
			</div>
			<ol className="flex flex-col gap-1 rounded-xl border bg-card p-4">
				{rows.map(({ currency, value, pairs }) => (
					<li
						key={currency}
						title={copy.pairs(pairs)}
						className="grid grid-cols-[8.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-md px-1 py-1 hover:bg-muted/50 max-sm:grid-cols-[3.5rem_minmax(0,1fr)_4.5rem]"
					>
						<span className="truncate text-sm">
							<span className="font-medium">
								{currency}
								{pairs === 1 && (
									<span title={copy.thin} className="text-muted-foreground">
										*
									</span>
								)}
							</span>{' '}
							<span className="text-muted-foreground max-sm:hidden">
								{placeOf(currency)}
							</span>
						</span>
						<span aria-hidden="true" className="relative h-3">
							<span className="absolute inset-y-[-0.35rem] left-1/2 w-px bg-border" />
							<span
								className={cn(
									'absolute inset-y-0',
									value >= 0
										? 'left-1/2 rounded-r-sm bg-up'
										: 'right-1/2 rounded-l-sm bg-down',
								)}
								style={{ width: `${(Math.abs(value) / largest) * 50}%` }}
							/>
						</span>
						<span className="text-right font-data text-sm tabular-nums">
							{percentText(value)}
						</span>
					</li>
				))}
			</ol>
			{thin && <p className="text-sm text-muted-foreground">{copy.thinNote}</p>}
		</div>
	)
}
