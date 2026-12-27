import { Link } from '@tanstack/react-router'
import { useState } from 'react'

import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { AnalysisRulesButton, MarketLean, RecommendationCard } from '#/analysis'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { Status } from '@ui/status'

import { formatChange, formatPrice, movementOf } from '../engine/signal'
import { useHistory } from '../hooks/use-admin'
import { useMarkets, type Market } from '../hooks/use-markets'
import { adminCopy, fill } from '../copy'
import { MarketStatus } from './instrument-line'
import { MarketChart } from './market-chart'
import { Trace } from './trace'

const copy = adminCopy.market
const DAY = 86_400_000
const STALE = 2 * 3_600_000
const SHOWN = 6
const moment = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	hour: '2-digit',
	minute: '2-digit',
})

const Reading = ({ label, value }: { label: string; value: number }) => (
	<span className="flex items-baseline gap-2">
		<span className="text-sm text-muted-foreground">{label}</span>
		<span className="font-data">{formatPrice(value)}</span>
	</span>
)

const Lead = ({ market }: { market: Market }) => {
	const { target } = market
	const now = useNow(60_000)
	const history = useHistory(target)
	const points = history.data ?? []
	const movement = movementOf(points.map((point) => point.close))
	const rising = (movement?.ratio ?? 0) >= 0
	const span = (points.at(-1)?.time ?? 0) - (points[0]?.time ?? 0)
	const days = Math.round(span / DAY)
	const covered = market.coveredTo
	const stale = covered && now - covered.getTime() > STALE ? covered : undefined

	return (
		<section
			aria-label={market.symbol}
			className="flex min-h-[25rem] min-w-0 flex-col overflow-hidden rounded-xl border bg-card"
		>
			<header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-6 pt-6">
				<div className="flex items-center gap-3.5">
					<InstrumentIcon instrument={market} className="size-11" />
					<div className="flex flex-col">
						<h2 className="text-lg font-semibold">{market.symbol}</h2>
						<p className="text-sm text-muted-foreground">{market.name}</p>
					</div>
				</div>
				{movement && (
					<p className="flex flex-col sm:items-end">
						<span className="font-data text-4xl leading-none font-medium tracking-tight sm:text-5xl">
							{formatPrice(movement.last)}
						</span>
						<span className={cn('mt-2 font-data', rising ? 'text-up' : 'text-down')}>
							{formatChange(movement.ratio)}{' '}
							<span className="font-sans text-sm text-muted-foreground">
								{days > 1 ? fill(copy.days, { days }) : copy.day}
							</span>
						</span>
						{stale && (
							<span className="mt-0.5 text-sm text-warning">
								{fill(copy.asOf, { time: moment.format(stale) })}
							</span>
						)}
					</p>
				)}
			</header>
			{movement ? (
				<MarketChart points={points} rising={rising} className="min-h-52 flex-1" />
			) : (
				<div className="flex flex-1 items-center justify-center px-6 text-muted-foreground">
					{history.isError ? (
						<Status level="critical">{copy.failed}</Status>
					) : (
						<p>{target ? adminCopy.common.loading : copy.noChart}</p>
					)}
				</div>
			)}
			<footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t px-6 py-3.5 text-sm">
				<Button asChild variant="outline">
					<Link to="/chart" search={{ market: market.id }}>
						{copy.open}
					</Link>
				</Button>
				{market.series && <MarketStatus series={market.series} />}
				{movement && (
					<span className="ml-auto flex gap-6">
						<Reading label={copy.low} value={movement.low} />
						<Reading label={copy.high} value={movement.high} />
					</span>
				)}
			</footer>
		</section>
	)
}

const Mini = ({ target }: { target: Market['target'] }) => {
	const history = useHistory(target)
	const closes = history.data?.map((point) => point.close)
	const movement = closes ? movementOf(closes) : undefined
	const rising = (movement?.ratio ?? 0) >= 0
	return (
		<>
			<Trace
				values={history.isError ? [] : closes}
				tone={rising ? 'up' : 'down'}
				className="h-8 w-16"
			/>
			<span className="flex w-20 flex-col items-end font-data text-sm">
				{movement ? formatPrice(movement.last) : '—'}
				{movement && (
					<span className={cn('text-xs', rising ? 'text-up' : 'text-down')}>
						{formatChange(movement.ratio)}
					</span>
				)}
			</span>
		</>
	)
}

export const MarketOverview = () => {
	const markets = useMarkets()
	const [picked, setPicked] = useState<string>()
	const [all, setAll] = useState(false)
	const lead = markets.find((market) => market.id === picked) ?? markets[0]
	if (!lead) return null

	return (
		<div className="flex flex-col gap-4">
			<div
				className={cn(
					'grid gap-4',
					markets.length > 1 && 'lg:grid-cols-[minmax(0,1fr)_21rem]',
				)}
			>
				<Lead key={lead.id} market={lead} />
				{markets.length > 1 && (
					<section
						aria-label={copy.others}
						className="flex flex-col rounded-xl border bg-card"
					>
						<h2 className="px-5 pt-5 pb-3 font-semibold">{copy.others}</h2>
						<ul className="flex max-h-[34rem] flex-col gap-0.5 overflow-y-auto px-2 pb-2">
							{(all ? markets : markets.slice(0, SHOWN)).map((market) => {
								const current = market === lead
								return (
									<li key={market.id}>
										<button
											type="button"
											aria-pressed={current}
											aria-label={fill(copy.show, { symbol: market.symbol })}
											onClick={() => setPicked(market.id)}
											className={cn(
												'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
												current && 'bg-accent',
											)}
										>
											<InstrumentIcon
												instrument={market}
												className="size-8"
											/>
											<span className="flex min-w-0 flex-1 flex-col gap-0.5">
												<span className="truncate font-medium">
													{market.symbol}
												</span>
												<MarketLean instrumentId={market.id} />
											</span>
											{market.target ? (
												<Mini target={market.target} />
											) : (
												<span className="w-24 text-right text-xs text-muted-foreground">
													{copy.waiting}
												</span>
											)}
										</button>
									</li>
								)
							})}
						</ul>
						{markets.length > SHOWN && !all && (
							<button
								type="button"
								onClick={() => setAll(true)}
								className="mt-auto cursor-pointer border-t px-5 py-3 text-left text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
							>
								{fill(copy.all, { count: markets.length })}
							</button>
						)}
					</section>
				)}
			</div>
			<RecommendationCard
				instrumentId={lead.id}
				symbol={lead.symbol}
				action={<AnalysisRulesButton />}
			/>
		</div>
	)
}
