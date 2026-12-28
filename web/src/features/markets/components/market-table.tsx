import { IconArrowDown, IconArrowUp, IconChartCandle } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'

import type { MarketRow, Period, Sort } from '../api/schemas'
import { marketsCopy as copy } from '../copy'
import type { MarketsSearch } from '../engine/market-list'
import { liveChange, priceText } from '../engine/numbers'
import {
	AdviceText,
	ChangeText,
	ClockLine,
	EconomyText,
	MovementMark,
	NextNews,
	TrendArrows,
} from './market-facts'
import { Sparkline } from './sparkline'

export type MarketRowsProps = {
	rows: readonly MarketRow[]
	period: Period
	prices: ReadonlyMap<string, number>
	now: number
	seesEconomy: boolean
	search: MarketsSearch
}

type SortProps = { sort: Sort; descending: boolean; onSort: (sort: Sort) => void }

export const MarketName = ({
	row,
	now,
	search,
}: {
	row: MarketRow
	now: number
	search: MarketsSearch
}) => (
	<div className="flex min-w-0 items-center gap-3">
		<InstrumentIcon instrument={row} className="size-7" />
		<div className="flex min-w-0 flex-col">
			<Link
				to="/markets/$marketId"
				params={{ marketId: row.id }}
				search={search}
				className="truncate rounded-sm font-medium outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-ring"
			>
				{row.name}
			</Link>
			<span className="text-xs text-muted-foreground">
				<ClockLine clock={row.clock} now={now} />
			</span>
		</div>
	</div>
)

export const ChartLink = ({ row }: { row: MarketRow }) => (
	<Button asChild variant="ghost" size="icon-sm" className="relative z-10">
		<Link
			to="/chart"
			search={{ market: row.id }}
			aria-label={copy.chartOf(row.name)}
			title={copy.openChart}
		>
			<IconChartCandle />
		</Link>
	</Button>
)

const HEAD = 'px-3 py-2 text-left text-xs font-medium text-muted-foreground whitespace-nowrap'

export const MarketTable = ({
	rows,
	period,
	prices,
	now,
	seesEconomy,
	search,
	sort,
	descending,
	onSort,
}: MarketRowsProps & SortProps) => {
	const heading = (label: string, key: Sort, right = false): ReactNode => {
		const active = sort === key
		const Arrow = descending ? IconArrowDown : IconArrowUp
		return (
			<th
				scope="col"
				aria-sort={active ? (descending ? 'descending' : 'ascending') : 'none'}
				className={cn(HEAD, right && 'text-right')}
			>
				<button
					type="button"
					onClick={() => onSort(key)}
					className={cn(
						'inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
						active && 'text-foreground',
					)}
				>
					{label}
					{active && <Arrow aria-hidden="true" className="size-3" />}
				</button>
			</th>
		)
	}
	return (
		<div className="overflow-x-auto rounded-xl border bg-card">
			<table className="w-full border-collapse">
				<thead className="border-b">
					<tr>
						{heading(copy.columns.market, 'name')}
						<th scope="col" className={cn(HEAD, 'text-right')}>
							{copy.columns.price}
						</th>
						{heading(copy.columns.change(copy.periods[period]), 'change', true)}
						{heading(copy.columns.movement, 'volatility')}
						<th scope="col" className={HEAD}>
							{copy.columns.trend}
						</th>
						<th scope="col" className={HEAD}>
							{copy.columns.advice}
						</th>
						{seesEconomy && (
							<>
								<th scope="col" className={HEAD}>
									{copy.columns.economy}
								</th>
								{heading(copy.columns.news, 'release')}
							</>
						)}
						<th scope="col" className={HEAD}>
							<span className="sr-only">{copy.columns.chart}</span>
						</th>
					</tr>
				</thead>
				<tbody className="divide-y">
					{rows.map((row) => {
						const { metrics } = row
						const live = row.clock.state === 'closed' ? undefined : prices.get(row.id)
						const change = metrics
							? liveChange(metrics.changes[period], metrics.price, live)
							: null
						return (
							<tr
								key={row.id}
								className="relative transition-colors hover:bg-muted/40"
							>
								<td className="max-w-52 px-3 py-2.5">
									<MarketName row={row} now={now} search={search} />
								</td>
								{metrics ? (
									<>
										<td className="px-3 py-2.5 text-right font-data tabular-nums">
											{priceText(live ?? metrics.price)}
										</td>
										<td className="px-3 py-2.5">
											<span className="flex items-center justify-end gap-3">
												<Sparkline
													values={metrics.spark}
													change={change}
													className="w-20"
												/>
												<ChangeText
													change={change}
													className="w-16 text-right"
												/>
											</span>
										</td>
										<td className="relative z-10 px-3 py-2.5 whitespace-nowrap">
											<MovementMark volatility={metrics.volatility} />
										</td>
									</>
								) : (
									<td
										colSpan={3}
										className="px-3 py-2.5 text-sm text-muted-foreground"
									>
										{copy.preparing}
									</td>
								)}
								<td className="relative z-10 px-3 py-2.5">
									{row.advice && <TrendArrows frames={row.advice.frames} />}
								</td>
								<td className="relative z-10 px-3 py-2.5 whitespace-nowrap">
									<AdviceText advice={row.advice} />
								</td>
								{seesEconomy && (
									<>
										<td className="px-3 py-2.5 whitespace-nowrap">
											<EconomyText advice={row.advice} />
										</td>
										<td className="relative z-10 max-w-44 px-3 py-2.5">
											<NextNews news={row.news} now={now} />
										</td>
									</>
								)}
								<td className="px-2 py-2.5 text-right">
									<ChartLink row={row} />
								</td>
							</tr>
						)
					})}
				</tbody>
			</table>
		</div>
	)
}
