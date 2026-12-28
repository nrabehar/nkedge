import { Link } from '@tanstack/react-router'

import { MarketOverview } from '#/admin'
import type { TrustState } from '#/signals'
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

const UNPROVEN: ReadonlySet<TrustState['kind']> = new Set(['testing', 'trial', 'none'])

const headlineText = (headline: Headline, trust: TrustState | undefined): string => {
	if (headline.kind === 'issues') return copy.headline.issues(headline.count)
	if (headline.kind === 'next')
		return headline.stage === 'markets' && trust
			? copy.trust.headline(trust)
			: copy.stages[headline.stage].headline
	return copy.headline[headline.kind]
}

const readerText = (open: number | undefined, trust: TrustState | undefined): string => {
	if (open === undefined) return copy.headline.plain
	if (open === 0 && trust && UNPROVEN.has(trust.kind)) return copy.trust.headline(trust)
	return open === 0 ? copy.headline.noSignals : copy.headline.signals(open)
}

export const HomePage = () => {
	const now = useNow(30_000)
	const { stages, issues, open, headline, trust, failed, retry } = useDesk(now)
	const canSeeReleases = useCan('use_fundamentals')
	const reader = stages.length === 0 && headline.kind === 'running'
	const waiting = trust && UNPROVEN.has(trust.kind) ? copy.trust.text(trust) : undefined
	const atTests = headline.kind === 'next' && headline.stage === 'markets'
	const hint =
		(reader && open?.length === 0) || atTests
			? (waiting ?? (reader ? copy.headline.signalHint : undefined))
			: reader && open
				? copy.headline.signalHint
				: undefined

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-5 pt-2 pb-3">
				<header className="flex flex-wrap items-end justify-between gap-4">
					<h1
						aria-live="polite"
						className="text-3xl font-semibold tracking-tight text-balance [font-stretch:112%] sm:text-4xl"
					>
						{reader ? readerText(open?.length, trust) : headlineText(headline, trust)}
					</h1>
					{hint && (
						<p className="order-last w-full max-w-2xl text-pretty text-muted-foreground">
							{hint}
						</p>
					)}
					<div className="flex flex-wrap gap-2">
						{trust && (
							<Button asChild size="lg" variant="outline">
								<Link to="/signals">{copy.results}</Link>
							</Button>
						)}
						<Button asChild size="lg">
							<Link to="/chart">{copy.chart}</Link>
						</Button>
					</div>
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
			{headline.kind !== 'loading' && stages.length > 0 && (
				<StageChain stages={stages} trust={trust} />
			)}
			{canSeeReleases && <NextReleases now={now} />}
		</div>
	)
}
