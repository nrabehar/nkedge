import { Status } from '@ui/status'

import type { JournalPosition, TradeContext } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatShare, toneOf } from '../engine/format'
import { summarizeOpen } from '../engine/position-live'
import { Figure } from './figure'

const copy = journalCopy.positions

type OpenSummaryProps = {
	positions: readonly JournalPosition[]
	currency: string
	context: TradeContext | undefined
}

export const OpenSummary = ({ positions, currency, context }: OpenSummaryProps) => {
	const summary = summarizeOpen(positions)
	const balance = context?.balance ?? 0
	const riskShare = balance > 0 ? (summary.risk / balance) * 100 : undefined
	const limits = context?.settings
	const lostToday = balance > 0 ? (-(context?.dayResult ?? 0) / balance) * 100 : 0
	const overRisk =
		riskShare !== undefined && limits !== undefined && riskShare > limits.maxOpenRiskPercent
	const stopToday = limits !== undefined && lostToday >= limits.maxDailyLossPercent
	return (
		<dl className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
			<Figure
				label={copy.now}
				value={formatMoney(summary.result, currency, { signed: true })}
				tone={toneOf(summary.result)}
				detail={summary.unknown > 0 && copy.incomplete(summary.unknown)}
			/>
			<Figure
				label={copy.atRisk}
				value={formatMoney(-summary.risk, currency)}
				detail={
					<>
						{riskShare !== undefined && limits && (
							<Status level={overRisk ? 'warning' : 'fine'}>
								{copy.ofAccount(
									formatShare(riskShare),
									formatShare(limits.maxOpenRiskPercent),
								)}
							</Status>
						)}
						{summary.withoutStop > 0 && (
							<Status level="warning">{copy.noStop(summary.withoutStop)}</Status>
						)}
					</>
				}
			/>
			<Figure
				label={copy.today}
				value={
					context
						? formatMoney(context.dayResult, currency, { signed: true })
						: journalCopy.none
				}
				tone={toneOf(context?.dayResult ?? null)}
				detail={
					limits &&
					(stopToday ? (
						<Status level="critical">{copy.dayReached}</Status>
					) : (
						copy.dayLimit(
							formatMoney((balance * limits.maxDailyLossPercent) / 100, currency),
						)
					))
				}
			/>
		</dl>
	)
}
