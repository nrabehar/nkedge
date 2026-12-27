import { Link } from '@tanstack/react-router'

import { MarketOverview } from '#/admin'
import { useCan } from '#/auth'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { PageLoading } from '@ui/page-layout'
import { Status } from '@ui/status'

import { homeCopy as copy } from '../copy'
import type { Headline } from '../engine/desk'
import { useDesk } from '../hooks/use-desk'
import { IssueList } from './issue-list'
import { NextReleases } from './next-releases'
import { OpenSignals } from './open-signals'
import { StageChain } from './stage-chain'

const headlineText = (headline: Headline): string => {
	if (headline.kind === 'issues') return copy.headline.issues(headline.count)
	if (headline.kind === 'next') return copy.stages[headline.stage].headline
	return copy.headline[headline.kind]
}

const readerText = (open: number | undefined): string => {
	if (open === undefined) return copy.headline.plain
	return open === 0 ? copy.headline.noSignals : copy.headline.signals(open)
}

export const HomePage = () => {
	const now = useNow(30_000)
	const { stages, issues, open, headline, failed, retry } = useDesk(now)
	const canSeeReleases = useCan('use_fundamentals')
	const reader = stages.length === 0 && headline.kind === 'running'

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-5 pt-2 pb-3">
				<header className="flex flex-wrap items-end justify-between gap-4">
					<h1
						aria-live="polite"
						className="text-3xl font-semibold tracking-tight text-balance [font-stretch:112%] sm:text-4xl"
					>
						{reader ? readerText(open?.length) : headlineText(headline)}
					</h1>
					{reader && open && (
						<p className="order-last w-full max-w-2xl text-pretty text-muted-foreground">
							{copy.headline.signalHint}
						</p>
					)}
					<Button asChild size="lg">
						<Link to="/chart">{copy.chart}</Link>
					</Button>
				</header>
				{headline.kind === 'loading' && <PageLoading />}
				{failed > 0 && (
					<div className="flex flex-wrap items-center gap-3 text-sm">
						<Status level="warning">{copy.failed(failed)}</Status>
						<Button size="sm" variant="outline" onClick={retry}>
							{copy.retry}
						</Button>
					</div>
				)}
				{issues.length > 0 && <IssueList issues={issues} />}
			</div>
			{open && open.length > 0 && <OpenSignals signals={open} />}
			<MarketOverview />
			{headline.kind !== 'loading' && stages.length > 0 && <StageChain stages={stages} />}
			{canSeeReleases && <NextReleases now={now} />}
		</div>
	)
}
