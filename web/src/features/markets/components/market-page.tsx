import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { HttpError } from '$api/http-client'
import { RecommendationCard } from '#/analysis'
import { cn } from '$/cn'
import { useNow } from '$/use-now'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'
import { PageHeader, PageLoading, PageNotice } from '@ui/page-layout'
import { Status } from '@ui/status'

import type { MarketDetail } from '../api/schemas'
import { marketsCopy } from '../copy'
import type { MarketsSearch } from '../engine/market-list'
import { liveChange, priceText } from '../engine/numbers'
import { useLivePrices } from '../hooks/use-live-prices'
import { useMarket } from '../hooks/use-markets'
import { HourChart, MonthChart, WeekdayChart } from './habits'
import { ChangeText, ClockLine, MovementMark } from './market-facts'
import { MarketLinks } from './market-links'
import { TopNews, UpcomingNews } from './market-news'
import { PriceChart } from './price-chart'
import { PricePlace } from './price-place'

const copy = marketsCopy.detail

const Panel = ({
	title,
	children,
	className,
}: {
	title: string
	children: ReactNode
	className?: string
}) => (
	<section
		aria-label={title}
		className={cn('flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5', className)}
	>
		<h2 className="text-lg font-semibold tracking-tight">{title}</h2>
		{children}
	</section>
)

type MarketPageProps = {
	id: string
	search: MarketsSearch
	onSearch: (next: MarketsSearch) => void
}

const Loaded = ({
	detail,
	search,
	onSearch,
}: Omit<MarketPageProps, 'id'> & { detail: MarketDetail }) => {
	const { market, profile, topReleases, pair } = detail
	const { metrics } = market
	const now = useNow(30_000)
	const period = search.period ?? 'day'
	const { prices } = useLivePrices(market.clock.state === 'closed' ? [] : [market.id])
	const live = prices.get(market.id)
	const change = metrics ? liveChange(metrics.changes[period], metrics.price, live) : null

	return (
		<div className="flex flex-col gap-6">
			<PageHeader
				trail={[
					<Link key="markets" to="/markets" search={search}>
						{marketsCopy.title}
					</Link>,
					market.name,
				]}
				title={
					<>
						<InstrumentIcon instrument={market} className="size-9" />
						{market.name}
					</>
				}
				meta={
					<>
						<ClockLine clock={market.clock} now={now} />
						{metrics && <MovementMark volatility={metrics.volatility} />}
					</>
				}
				actions={
					<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
						{metrics && (
							<p className="flex flex-col sm:items-end">
								<span className="font-data text-2xl font-medium tabular-nums">
									{priceText(live ?? metrics.price)}
								</span>
								<span className="text-sm">
									<ChangeText change={change} />{' '}
									<span className="text-muted-foreground">
										{marketsCopy.columns
											.change(marketsCopy.periods[period])
											.toLowerCase()}
									</span>
								</span>
							</p>
						)}
						<Button asChild size="lg">
							<Link to="/chart" search={{ market: market.id }}>
								{marketsCopy.openChart}
							</Link>
						</Button>
					</div>
				}
			/>
			{!metrics && <Status level="busy">{marketsCopy.preparingAll}</Status>}
			<RecommendationCard instrumentId={market.id} symbol={market.symbol} />
			{metrics && (
				<PriceChart
					metrics={metrics}
					period={period}
					change={change}
					onPeriod={(next) => onSearch({ ...search, period: next })}
				/>
			)}
			<div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
				{metrics && (
					<Panel title={copy.where}>
						<PricePlace metrics={metrics} />
					</Panel>
				)}
				<Panel title={copy.habits}>
					{profile ? (
						<>
							<HourChart profile={profile} now={now} />
							<WeekdayChart weekdays={profile.weekdays} />
						</>
					) : (
						<p className="text-muted-foreground">{copy.noProfile}</p>
					)}
				</Panel>
				{topReleases && (
					<Panel title={copy.news}>
						<TopNews releases={topReleases} minutes={detail.reactionMinutes} />
					</Panel>
				)}
				{market.news && pair && (
					<Panel title={copy.upcoming}>
						<UpcomingNews
							marketId={market.id}
							subjects={`${pair.base},${pair.quote}`}
							now={now}
						/>
					</Panel>
				)}
				{profile && (
					<Panel title={copy.months}>
						<MonthChart months={profile.months} />
					</Panel>
				)}
				<Panel title={copy.links}>
					<MarketLinks links={detail.links} days={detail.linkDays} search={search} />
				</Panel>
			</div>
		</div>
	)
}

export const MarketPage = ({ id, search, onSearch }: MarketPageProps) => {
	const market = useMarket(id)
	if (market.data) return <Loaded detail={market.data} search={search} onSearch={onSearch} />
	if (market.isPending) return <PageLoading />
	if (market.error instanceof HttpError && [400, 404].includes(market.error.status))
		return (
			<PageNotice
				title={copy.missing.title}
				action={
					<Button asChild variant="outline">
						<Link to="/markets" search={search}>
							{copy.back}
						</Link>
					</Button>
				}
			>
				{copy.missing.text}
			</PageNotice>
		)
	return (
		<div className="flex items-center gap-3">
			<Status level="critical">{marketsCopy.failed}</Status>
			<Button size="sm" variant="outline" onClick={() => void market.refetch()}>
				{marketsCopy.retry}
			</Button>
		</div>
	)
}
