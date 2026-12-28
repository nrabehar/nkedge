import { marketsCopy as copy } from '../copy'
import { liveChange, priceText } from '../engine/numbers'
import {
	AdviceText,
	ChangeText,
	EconomyText,
	MovementMark,
	NextNews,
	TrendArrows,
} from './market-facts'
import { ChartLink, MarketName, type MarketRowsProps } from './market-table'
import { Sparkline } from './sparkline'

export const MarketTiles = ({
	rows,
	period,
	prices,
	now,
	seesEconomy,
	search,
}: MarketRowsProps) => (
	<ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3">
		{rows.map((row) => {
			const { metrics } = row
			const live = row.clock.state === 'closed' ? undefined : prices.get(row.id)
			const change = metrics ? liveChange(metrics.changes[period], metrics.price, live) : null
			return (
				<li
					key={row.id}
					className="relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/30"
				>
					<div className="flex items-start justify-between gap-2">
						<MarketName row={row} now={now} search={search} />
						<ChartLink row={row} />
					</div>
					{metrics ? (
						<>
							<div className="flex items-end justify-between gap-3">
								<span className="flex flex-col">
									<span className="font-data text-xl tabular-nums">
										{priceText(live ?? metrics.price)}
									</span>
									<span className="text-sm">
										<ChangeText change={change} />{' '}
										<span className="text-muted-foreground">
											{copy.columns
												.change(copy.periods[period])
												.toLowerCase()}
										</span>
									</span>
								</span>
								<Sparkline
									values={metrics.spark}
									change={change}
									className="h-10"
								/>
							</div>
							<div className="relative z-10 flex items-center justify-between gap-3">
								<MovementMark volatility={metrics.volatility} />
								{row.advice && <TrendArrows frames={row.advice.frames} />}
							</div>
						</>
					) : (
						<p className="text-sm text-muted-foreground">{copy.preparing}</p>
					)}
					<dl className="grid grid-cols-2 gap-3 border-t pt-3">
						<div>
							<dt className="text-xs text-muted-foreground">{copy.columns.advice}</dt>
							<dd className="relative z-10">
								<AdviceText advice={row.advice} />
							</dd>
						</div>
						{seesEconomy && (
							<div>
								<dt className="text-xs text-muted-foreground">
									{copy.columns.economy}
								</dt>
								<dd>
									<EconomyText advice={row.advice} />
								</dd>
							</div>
						)}
						{seesEconomy && (
							<div className="col-span-2 min-w-0">
								<dt className="text-xs text-muted-foreground">
									{copy.columns.news}
								</dt>
								<dd className="relative z-10">
									<NextNews news={row.news} now={now} />
								</dd>
							</div>
						)}
					</dl>
				</li>
			)
		})}
	</ul>
)
