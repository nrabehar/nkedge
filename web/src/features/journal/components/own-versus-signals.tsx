import { PageSection } from '@ui/page-layout'

import type { ResultRow } from '../api/journal-api'
import { journalCopy } from '../copy'
import { formatMoney, formatShare, toneOf } from '../engine/format'
import { ownVersusSignals, statsOf } from '../engine/results'

const copy = journalCopy.results

const Side = ({
	title,
	rows,
	currency,
}: {
	title: string
	rows: readonly ResultRow[]
	currency: string
}) => {
	const stats = statsOf(rows, 0)
	return (
		<div className="flex flex-col gap-1 border-t pt-3">
			<h3 className="text-sm font-medium">{title}</h3>
			{stats.trades === 0 ? (
				<p className="text-sm text-muted-foreground">{copy.versusEmpty}</p>
			) : (
				<>
					<p className="flex items-baseline gap-2">
						<span
							className={`font-data text-xl font-medium tracking-tight ${toneOf(stats.expectancy)}`}
						>
							{formatMoney(stats.expectancy, currency, { signed: true })}
						</span>
						<span className="text-sm text-muted-foreground">{copy.average}</span>
					</p>
					<p className="text-sm text-muted-foreground tabular-nums">
						{copy.groupTrades(stats.trades, formatShare(stats.winRate * 100, 0))}
					</p>
				</>
			)}
		</div>
	)
}

export const OwnVersusSignals = ({
	rows,
	currency,
	minTrades,
}: {
	rows: readonly ResultRow[]
	currency: string
	minTrades: number
}) => {
	const { own, signals } = ownVersusSignals(rows)
	return (
		<PageSection title={copy.versus}>
			<div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
				<Side title={copy.own} rows={own} currency={currency} />
				<Side title={copy.signals} rows={signals} currency={currency} />
			</div>
			{Math.min(own.length, signals.length) < minTrades && (
				<p className="text-sm text-muted-foreground">{copy.versusFew(minTrades)}</p>
			)}
		</PageSection>
	)
}
