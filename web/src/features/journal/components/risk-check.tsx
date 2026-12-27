import { formatRelative } from '#/auth'
import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Status } from '@ui/status'

import type { TradeContext } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatShare, formatStamp, formatTimes } from '../engine/format'
import { planMoney, riskWarnings, type RiskWarning, type TradePlan } from '../engine/sizing'

const copy = journalCopy.warnings
const words = journalCopy.form

const SERIOUS: ReadonlySet<RiskWarning['kind']> = new Set(['no_stop', 'trade_risk', 'day_loss'])

const warningText = (warning: RiskWarning): string => {
	switch (warning.kind) {
		case 'no_stop':
		case 'no_rate':
		case 'economy':
			return copy[warning.kind]
		case 'unlimited':
			return copy.unlimited(warning.count)
		case 'same_bet':
			return copy.same_bet(warning.symbols.join(', '))
		case 'release':
			return copy.release(warning.title, formatStamp(warning.at))
		default:
			return copy[warning.kind](formatShare(warning.percent), formatShare(warning.limit))
	}
}

const Figure = ({
	label,
	value,
	detail,
	tone,
}: {
	label: string
	value: string
	detail?: string | undefined
	tone: string
}) => (
	<div className="flex min-w-0 flex-col gap-0.5">
		<dt className="text-xs text-muted-foreground">{label}</dt>
		<dd className={cn('truncate font-data text-lg font-medium', tone)}>{value}</dd>
		<dd className="min-h-4 text-xs text-muted-foreground">{detail}</dd>
	</div>
)

export const RiskCheck = ({ plan, context }: { plan: TradePlan; context: TradeContext }) => {
	const now = useNow(30_000)
	const money = planMoney(plan, context.balance)
	const ready = plan.entry !== undefined && plan.size !== undefined
	const warnings = ready ? riskWarnings(plan, context) : []
	return (
		<section aria-label={copy.title} className="flex flex-col gap-3 rounded-lg bg-muted/60 p-4">
			<dl className="grid grid-cols-2 gap-4">
				<Figure
					label={words.planRisk}
					value={
						money.risk === undefined
							? journalCopy.none
							: formatMoney(money.risk, context.currency)
					}
					detail={
						money.riskPercent === undefined
							? undefined
							: words.planShare(formatShare(money.riskPercent, 2))
					}
					tone={money.risk === undefined ? 'text-muted-foreground' : 'text-down'}
				/>
				<Figure
					label={words.planGain}
					value={
						money.gain === undefined
							? journalCopy.none
							: formatMoney(money.gain, context.currency)
					}
					detail={
						money.reward === undefined
							? undefined
							: words.planReward(formatTimes(money.reward))
					}
					tone={money.gain === undefined ? 'text-muted-foreground' : 'text-up'}
				/>
			</dl>
			<div aria-live="polite" className="flex flex-col gap-1.5 border-t pt-3 text-sm">
				{!ready && <p className="text-muted-foreground">{copy.incomplete}</p>}
				{ready && warnings.length === 0 && <Status level="success">{copy.fine}</Status>}
				{warnings.map((warning) => (
					<Status
						key={warning.kind}
						level={SERIOUS.has(warning.kind) ? 'critical' : 'warning'}
						className="items-start [&>svg]:mt-0.5"
					>
						<span className="text-foreground">{warningText(warning)}</span>
					</Status>
				))}
			</div>
			{context.rate !== null && context.rateAt !== null && plan.rate === context.rate && (
				<p className="text-xs text-muted-foreground">
					{words.rateUsed(
						context.quoteCurrency ?? '',
						String(Number(context.rate.toPrecision(6))),
						context.currency,
						formatRelative(new Date(context.rateAt), now),
					)}
				</p>
			)}
		</section>
	)
}
