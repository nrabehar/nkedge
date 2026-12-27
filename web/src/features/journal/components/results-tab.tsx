import { useMemo } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading, PageNotice, PageSection } from '@ui/page-layout'
import { Segmented } from '@ui/segmented'
import { Status, type StatusLevel } from '@ui/status'

import type { JournalAccount, JournalResults } from '../api/journal-api'
import { journalCopy } from '../copy'
import { PERIODS, periodStart, type Period } from '../engine/page-search'
import { balanceCurve, statsOf, verdictOf, type Verdict } from '../engine/results'
import { useJournalResults, useJournalSettings } from '../hooks/use-journal'
import { BalanceChart } from './balance-chart'
import { DayCalendar } from './day-calendar'
import { OwnVersusSignals } from './own-versus-signals'
import { ResultFigures } from './result-figures'
import { ResultGroups } from './result-groups'

const copy = journalCopy.results
const LEVELS: Readonly<Record<Verdict, StatusLevel>> = {
	few: 'warning',
	unclear: 'warning',
	winning: 'success',
	losing: 'critical',
}

const Report = ({ data, minTrades }: { data: JournalResults; minTrades: number }) => {
	const { trades: rows, currency, balanceBefore } = data
	const stats = useMemo(() => statsOf(rows, balanceBefore), [rows, balanceBefore])
	const curve = useMemo(() => balanceCurve(rows, balanceBefore), [rows, balanceBefore])
	const estimated = rows.filter((row) => row.estimated).length
	const verdict = verdictOf(stats, minTrades)
	const notes = [
		data.unknownResults > 0 && copy.unknown(data.unknownResults),
		data.truncated && copy.truncated,
		estimated > 0 && copy.estimatedPart(estimated),
	].filter((note) => note !== false)
	return (
		<>
			<div className="flex flex-col gap-1.5">
				<Status level={LEVELS[verdict]} className="items-start [&>svg]:mt-1">
					<span className="text-foreground">
						{copy.verdict[verdict](stats.trades, minTrades)}
					</span>
				</Status>
				{notes.map((note) => (
					<p key={note} className="text-sm text-muted-foreground">
						{note}
					</p>
				))}
			</div>
			<ResultFigures stats={stats} currency={currency} />
			<PageSection title={copy.curve}>
				<BalanceChart
					points={curve}
					start={balanceBefore}
					startAt={rows[0]?.entryAt ?? ''}
					currency={currency}
				/>
			</PageSection>
			<ResultGroups rows={rows} currency={currency} />
			<div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
				<DayCalendar rows={rows} currency={currency} />
				<OwnVersusSignals rows={rows} currency={currency} minTrades={minTrades} />
			</div>
		</>
	)
}

type ResultsTabProps = {
	account: JournalAccount
	period: Period
	onPeriod: (period: Period) => void
}

export const ResultsTab = ({ account, period, onPeriod }: ResultsTabProps) => {
	const today = new Date(useNow(60_000)).toDateString()
	const from = useMemo(() => periodStart(period, new Date(today)), [period, today])
	const results = useJournalResults(account.id, from)
	const settings = useJournalSettings()
	const minTrades = settings.data?.minTrades
	return (
		<div className="flex flex-col gap-8">
			<Segmented
				label={copy.period}
				value={period}
				options={PERIODS.map((value) => ({ value, label: copy.periods[value] }))}
				onChange={onPeriod}
				className="w-full sm:w-96"
			/>
			{results.isError ? (
				<PageNotice
					action={
						<Button size="sm" variant="outline" onClick={() => void results.refetch()}>
							{journalCopy.retry}
						</Button>
					}
				>
					{journalCopy.failed}
				</PageNotice>
			) : !results.data || (minTrades === undefined && !settings.isError) ? (
				<PageLoading />
			) : results.data.trades.length === 0 ? (
				<PageNotice title={copy.empty}>
					{results.data.unknownResults > 0
						? copy.unknown(results.data.unknownResults)
						: copy.emptyHint}
				</PageNotice>
			) : (
				<div
					className={cn(
						'flex flex-col gap-10 transition-opacity',
						results.isPlaceholderData && 'opacity-60',
					)}
				>
					<Report data={results.data} minTrades={minTrades ?? 30} />
				</div>
			)}
		</div>
	)
}
