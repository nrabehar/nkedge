import type { BacktestMetrics, RiskStats, TradeStats } from '@nkedge/script'

import { cn } from '$/cn'

import {
	formatMoney,
	formatPercent,
	formatRatio,
	formatSigned,
	formatSignedPercent,
	trend,
} from '../engine/format-stats'
import { useWorkbenchCopy } from '../locales'

type Cell = { text: string; tone?: string }
type Row = { label: string; cells: readonly [Cell, Cell, Cell] | Cell }

const plain = (text: string): Cell => ({ text })
const signed = (value: number, text: string): Cell => ({ text, tone: trend(value) })

const riskRows = (
	risk: RiskStats,
	rows: ReturnType<typeof useWorkbenchCopy>['tester']['rows'],
): Row[] => [
	{ label: rows.initialCapital, cells: plain(formatMoney(risk.initialCapital)) },
	{ label: rows.finalEquity, cells: plain(formatMoney(risk.finalEquity)) },
	{
		label: rows.totalReturn,
		cells: signed(risk.totalReturn, formatSignedPercent(risk.totalReturn)),
	},
	{
		label: rows.annualizedReturn,
		cells: signed(risk.annualizedReturn ?? 0, formatSignedPercent(risk.annualizedReturn)),
	},
	{
		label: rows.buyAndHold,
		cells: signed(risk.buyAndHold, formatSignedPercent(risk.buyAndHold)),
	},
	{ label: rows.openProfit, cells: signed(risk.openProfit, formatSigned(risk.openProfit)) },
	{ label: rows.maxDrawdown, cells: plain(formatMoney(risk.maxDrawdown)) },
	{ label: rows.maxDrawdownPercent, cells: plain(formatPercent(risk.maxDrawdownPercent)) },
	{ label: rows.maxRunUp, cells: plain(formatMoney(risk.maxRunUp)) },
	{ label: rows.sharpe, cells: plain(formatRatio(risk.sharpe)) },
	{ label: rows.sortino, cells: plain(formatRatio(risk.sortino)) },
	{ label: rows.exposure, cells: plain(formatPercent(risk.exposure, 1)) },
]

const triple = (
	metrics: BacktestMetrics,
	pick: (stats: TradeStats) => Cell,
): readonly [Cell, Cell, Cell] => [pick(metrics.all), pick(metrics.long), pick(metrics.short)]

const tradeRows = (
	metrics: BacktestMetrics,
	rows: ReturnType<typeof useWorkbenchCopy>['tester']['rows'],
): Row[] => [
	{
		label: rows.netProfit,
		cells: triple(metrics, (stats) => signed(stats.netProfit, formatSigned(stats.netProfit))),
	},
	{
		label: rows.grossProfit,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.grossProfit))),
	},
	{
		label: rows.grossLoss,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.grossLoss))),
	},
	{
		label: rows.profitFactor,
		cells: triple(metrics, (stats) => plain(formatRatio(stats.profitFactor))),
	},
	{
		label: rows.commission,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.commission))),
	},
	{ label: rows.totalTrades, cells: triple(metrics, (stats) => plain(String(stats.trades))) },
	{ label: rows.winners, cells: triple(metrics, (stats) => plain(String(stats.winners))) },
	{ label: rows.losers, cells: triple(metrics, (stats) => plain(String(stats.losers))) },
	{
		label: rows.percentProfitable,
		cells: triple(metrics, (stats) => plain(formatPercent(stats.percentProfitable))),
	},
	{
		label: rows.averageTrade,
		cells: triple(metrics, (stats) =>
			signed(stats.averageTrade, formatSigned(stats.averageTrade)),
		),
	},
	{
		label: rows.averageWin,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.averageWin))),
	},
	{
		label: rows.averageLoss,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.averageLoss))),
	},
	{
		label: rows.payoffRatio,
		cells: triple(metrics, (stats) => plain(formatRatio(stats.payoffRatio))),
	},
	{
		label: rows.largestWin,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.largestWin))),
	},
	{
		label: rows.largestLoss,
		cells: triple(metrics, (stats) => plain(formatMoney(stats.largestLoss))),
	},
	{
		label: rows.maxConsecutiveWins,
		cells: triple(metrics, (stats) => plain(String(stats.maxConsecutiveWins))),
	},
	{
		label: rows.maxConsecutiveLosses,
		cells: triple(metrics, (stats) => plain(String(stats.maxConsecutiveLosses))),
	},
	{
		label: rows.averageBars,
		cells: triple(metrics, (stats) => plain(stats.averageBars.toFixed(1))),
	},
	{
		label: rows.averageBarsWinners,
		cells: triple(metrics, (stats) => plain(stats.averageBarsWinners.toFixed(1))),
	},
	{
		label: rows.averageBarsLosers,
		cells: triple(metrics, (stats) => plain(stats.averageBarsLosers.toFixed(1))),
	},
]

const Section = ({
	title,
	rows,
	columns,
}: {
	title: string
	rows: readonly Row[]
	columns: readonly string[] | undefined
}) => (
	<>
		<tr className="bg-muted/40">
			<th
				scope="colgroup"
				className="px-3 py-1 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase"
			>
				{title}
			</th>
			{columns ? (
				columns.map((column) => (
					<th
						key={column}
						scope="col"
						className="px-3 py-1 text-right text-xs font-medium text-muted-foreground"
					>
						{column}
					</th>
				))
			) : (
				<th colSpan={3} scope="col">
					{'\u00a0'}
				</th>
			)}
		</tr>
		{rows.map((row) => {
			const cells = Array.isArray(row.cells) ? row.cells : [row.cells]
			return (
				<tr key={row.label} className="border-b border-border/50">
					<th scope="row" className="px-3 py-1 text-left font-normal">
						{row.label}
					</th>
					{cells.map((cell, index) => (
						<td
							key={index}
							colSpan={cells.length === 1 ? 3 : 1}
							className={cn('px-3 py-1 text-right tabular-nums', cell.tone)}
						>
							{cell.text}
						</td>
					))}
				</tr>
			)
		})}
	</>
)

export const PerformanceTable = ({ metrics }: { metrics: BacktestMetrics }) => {
	const { tester: copy } = useWorkbenchCopy()
	return (
		<div className="min-h-0 flex-1 overflow-auto">
			<table className="w-full border-collapse text-sm">
				<tbody>
					<Section
						title={copy.rows.returns}
						rows={riskRows(metrics.risk, copy.rows)}
						columns={undefined}
					/>
					<Section
						title={copy.rows.trades}
						rows={tradeRows(metrics, copy.rows)}
						columns={[copy.scope.all, copy.scope.long, copy.scope.short]}
					/>
				</tbody>
			</table>
		</div>
	)
}
