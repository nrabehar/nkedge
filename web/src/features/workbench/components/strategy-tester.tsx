import { IconSettings, IconX } from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { Select } from '@ui/select'

import type { Bar } from '../engine/bar'
import { priceDigits } from '../engine/format'
import {
	formatMoney,
	formatPercent,
	formatRatio,
	formatSigned,
	formatSignedPercent,
	trend,
} from '../engine/format-stats'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { workbenchCopy } from '../copy'
import { PanelEmpty } from './side-panel'

import type { Value } from '@nkedge/script'

import type { FrameSet } from '../engine/frames'
import type { ScriptSymbol } from '../engine/script-symbol'

import { EquityChart } from './equity-chart'
import { OptimizerPanel } from './optimizer-panel'
import { PerformanceTable } from './performance-table'
import { TradesTable } from './trades-table'

type Tab = 'overview' | 'performance' | 'trades' | 'optimize'

type StrategyTesterProps = {
	strategies: readonly InstanceReport[]
	bars: readonly Bar[]
	step: number
	symbol: ScriptSymbol
	frames: FrameSet
	onApply: (instanceId: string, params: Record<string, Value>) => void
	onFocus: (time: number) => void
	onProperties: (instanceId: string) => void
	onAdd: () => void
	onClose: () => void
}

const Kpi = ({ label, value, tone }: { label: string; value: string; tone?: string }) => (
	<div className="min-w-28 rounded-md border bg-background px-3 py-1.5">
		<dt className="text-xs text-muted-foreground">{label}</dt>
		<dd className={cn('text-base font-medium tabular-nums', tone)}>{value}</dd>
	</div>
)

export const StrategyTester = ({
	strategies,
	bars,
	step,
	symbol,
	frames,
	onApply,
	onFocus,
	onProperties,
	onAdd,
	onClose,
}: StrategyTesterProps) => {
	const copy = workbenchCopy.tester
	const [tab, setTab] = useState<Tab>('overview')
	const [chosen, setChosen] = useState<string>()
	const report = strategies.find((item) => item.instanceId === chosen) ?? strategies[0]
	const result = report?.result
	const metrics = result?.metrics

	return (
		<section
			aria-label={copy.title}
			className="flex h-80 shrink-0 flex-col border-t bg-card text-card-foreground"
		>
			<header className="flex items-center gap-3 border-b px-3 py-1.5 max-md:flex-wrap max-md:gap-y-1">
				<h2 className="text-sm font-medium max-md:-order-2">{copy.title}</h2>
				{strategies.length > 1 && (
					<Select
						aria-label={copy.title}
						value={report?.instanceId}
						onValueChange={(value) => setChosen(value)}
						className="h-7 w-auto"
					>
						{strategies.map((item) => (
							<option key={item.instanceId} value={item.instanceId}>
								{item.name}
							</option>
						))}
					</Select>
				)}
				{strategies.length === 1 && (
					<span className="text-sm text-muted-foreground">{report?.name}</span>
				)}
				<div
					role="tablist"
					className="no-scrollbar relative ml-2 flex gap-1 max-md:ml-0 max-md:w-full max-md:overflow-x-auto max-md:*:shrink-0"
				>
					{(['overview', 'performance', 'trades', 'optimize'] as const).map((id) => (
						<button
							key={id}
							type="button"
							role="tab"
							aria-selected={tab === id}
							onClick={() => setTab(id)}
							className={cn(
								'cursor-pointer rounded-md px-2.5 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
								tab === id
									? 'bg-muted text-foreground'
									: 'text-muted-foreground hover:text-foreground',
							)}
						>
							{copy.tabs[id]}
						</button>
					))}
				</div>
				<div className="ml-auto flex items-center gap-1 max-md:-order-1">
					{report && (
						<Button
							variant="ghost"
							size="sm"
							onClick={() => onProperties(report.instanceId)}
						>
							<IconSettings />
							{copy.properties}
						</Button>
					)}
					<Button variant="ghost" size="icon" aria-label={copy.close} onClick={onClose}>
						<IconX />
					</Button>
				</div>
			</header>
			{!report || !result || !metrics ? (
				<PanelEmpty
					action={
						<Button size="sm" onClick={onAdd}>
							{copy.add}
						</Button>
					}
				>
					{copy.empty}
				</PanelEmpty>
			) : (
				<div role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-2 p-3">
					{report.status === 'failed' && (
						<p role="alert" className="text-sm text-down">
							{copy.failed} {report.message}
						</p>
					)}
					{result.pending.length > 0 && (
						<p className="text-xs text-muted-foreground">
							{copy.pending(result.pending.length)}
						</p>
					)}
					{tab === 'overview' && (
						<>
							<dl className="flex flex-wrap gap-2">
								<Kpi
									label={copy.kpi.netProfit}
									value={`${formatSigned(metrics.all.netProfit)} (${formatSignedPercent(
										metrics.all.netProfit / result.settings.capital,
									)})`}
									tone={trend(metrics.all.netProfit)}
								/>
								<Kpi
									label={copy.kpi.totalTrades}
									value={String(metrics.all.trades)}
								/>
								<Kpi
									label={copy.kpi.profitable}
									value={formatPercent(metrics.all.percentProfitable, 1)}
								/>
								<Kpi
									label={copy.kpi.profitFactor}
									value={formatRatio(metrics.all.profitFactor)}
								/>
								<Kpi
									label={copy.kpi.maxDrawdown}
									value={`${formatMoney(metrics.risk.maxDrawdown)} (${formatPercent(
										metrics.risk.maxDrawdownPercent,
									)})`}
									tone="text-down"
								/>
								<Kpi
									label={copy.kpi.sharpe}
									value={formatRatio(metrics.risk.sharpe)}
								/>
							</dl>
							<EquityChart
								equity={result.equity}
								drawdown={result.drawdown}
								bars={bars}
								capital={result.settings.capital}
							/>
						</>
					)}
					{tab === 'performance' && <PerformanceTable metrics={metrics} />}
					{tab === 'optimize' && (
						<OptimizerPanel
							key={report.instanceId}
							report={report}
							bars={bars}
							step={step}
							symbol={symbol}
							frames={frames}
							onApply={onApply}
						/>
					)}
					{tab === 'trades' && (
						<TradesTable
							trades={result.trades}
							openTrades={result.openTrades}
							digits={priceDigits(bars.at(-1)?.close)}
							onFocus={onFocus}
						/>
					)}
				</div>
			)}
		</section>
	)
}
