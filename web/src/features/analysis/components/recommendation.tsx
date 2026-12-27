import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { PageLoading } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { Analysis } from '../api/analysis-api'
import { analysisCopy as copy } from '../copy'
import { headlineOf } from '../engine/reading'
import { useAnalysis } from '../hooks/use-analysis'
import { Gauge } from './gauge'
import { EconomyList, EdgeNote, FrameList, LeanChips, LevelList, ProofNote } from './parts'

const STALE_MS = 2 * 3_600_000
const moment = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	hour: '2-digit',
	minute: '2-digit',
})

const Verdict = ({ analysis, large }: { analysis: Analysis; large?: boolean }) => {
	const now = useNow(60_000)
	const { title, text } = copy.headlines[headlineOf(analysis)]
	const stale = now - analysis.asOf.getTime() > STALE_MS
	return (
		<div className="flex flex-col items-center gap-3 text-center">
			<Gauge
				score={analysis.score}
				proven={analysis.proven}
				title={title}
				className={large ? 'max-w-64' : 'max-w-52'}
			/>
			<div className="flex flex-col gap-1">
				<p className={cn('font-semibold tracking-tight', large ? 'text-2xl' : 'text-xl')}>
					{title}
				</p>
				<p className="max-w-xs text-sm text-pretty text-muted-foreground">{text}</p>
				{stale && (
					<p className="text-sm text-warning">
						{copy.asOf(moment.format(analysis.asOf))}
					</p>
				)}
			</div>
		</div>
	)
}

const Loaded = ({
	instrumentId,
	children,
}: {
	instrumentId: string | undefined
	children: (analysis: Analysis) => ReactNode
}) => {
	const query = useAnalysis(instrumentId)
	if (query.data) return children(query.data)
	if (query.isError) return <Status level="critical">{copy.failed}</Status>
	if (query.data === null) return <p className="text-sm text-muted-foreground">{copy.none}</p>
	return <PageLoading />
}

export const RecommendationCard = ({
	instrumentId,
	symbol,
	action,
}: {
	instrumentId: string
	symbol: string
	action?: ReactNode
}) => (
	<section
		aria-label={`${copy.title}, ${symbol}`}
		className="flex flex-col gap-5 rounded-xl border bg-card p-6"
	>
		<header className="flex flex-wrap items-center justify-between gap-3">
			<h2 className="font-semibold">
				{copy.title} <span className="text-muted-foreground">{symbol}</span>
			</h2>
			{action}
		</header>
		<Loaded instrumentId={instrumentId}>
			{(analysis) => (
				<div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]">
					<div className="flex flex-col gap-5 md:max-lg:col-span-2">
						<Verdict analysis={analysis} large />
						{!analysis.adopted && <ProofNote analysis={analysis} />}
					</div>
					<div className="flex flex-col gap-6">
						<FrameList analysis={analysis} />
						<LevelList analysis={analysis} />
					</div>
					<div className="flex flex-col gap-6">
						<EconomyList analysis={analysis} />
						<EdgeNote analysis={analysis} />
					</div>
				</div>
			)}
		</Loaded>
	</section>
)

export const RecommendationDetails = ({ instrumentId }: { instrumentId: string | undefined }) => (
	<div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
		<Loaded instrumentId={instrumentId}>
			{(analysis) => (
				<>
					<Verdict analysis={analysis} />
					{!analysis.adopted && <ProofNote analysis={analysis} />}
					<FrameList analysis={analysis} />
					<EconomyList analysis={analysis} />
					<LevelList analysis={analysis} />
					<EdgeNote analysis={analysis} />
				</>
			)}
		</Loaded>
	</div>
)

export const MarketLean = ({ instrumentId }: { instrumentId: string }) => {
	const analysis = useAnalysis(instrumentId).data
	return analysis ? <LeanChips analysis={analysis} /> : null
}
