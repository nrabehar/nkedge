import { NkChevronUp, NkClose, NkEye, NkEyeOff, NkLock, NkSettings } from '@/shared/icons'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'

import type { CrosshairSnapshot } from '../chart/layer-types'
import { formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import type { Spread } from '../hooks/use-spread'
import { infoOf } from '../engine/resolutions'
import { workbenchCopy } from '../copy'
import type { ChartSettings } from '../state/chart-settings'
import type { MarketStatus } from '../hooks/use-instruments'

type ChartLegendProps = {
	symbol: string | undefined
	description: string | undefined
	source: string | undefined
	spread: Spread | undefined
	resolution: string
	digits: number
	snapshot: CrosshairSnapshot | undefined
	previousClose: number | undefined
	showVolume: boolean
	reports: readonly InstanceReport[]
	tops: readonly number[]
	loadingOlder: boolean
	status: ChartSettings['statusLine']
	instrumentType: string | undefined
	marketStatus: MarketStatus | undefined
	dayClose: number | undefined
	onToggle: (instanceId: string) => void
	onSettings: (instanceId: string) => void
	onRemove: (instanceId: string) => void
	locked: ReadonlySet<string>
}

const MARKET_DOT = {
	open: 'bg-up ring-up/25',
	closed: 'bg-down ring-down/25',
	unknown: 'bg-muted-foreground ring-muted-foreground/25',
} as const

const trendClass = { up: 'text-up', down: 'text-down', flat: 'text-muted-foreground' } as const

const Value = ({ label, value }: { label: string; value: string }) => (
	<span className="inline-flex gap-0.5">
		<span className="text-muted-foreground">{label}</span>
		<span>{value}</span>
	</span>
)

const HALO = '[text-shadow:0_0_2px_var(--background),0_0_6px_var(--background)]'

export const ChartLegend = ({
	symbol,
	description,
	source,
	spread,
	resolution,
	digits,
	snapshot,
	previousClose,
	showVolume,
	reports,
	tops,
	loadingOlder,
	status,
	instrumentType,
	marketStatus,
	dayClose,
	onToggle,
	onSettings,
	onRemove,
	locked,
}: ChartLegendProps) => {
	const legend = workbenchCopy.legend
	const [collapsed, setCollapsed] = useState(false)
	const timeframe = infoOf(resolution)?.label ?? resolution
	const bar = snapshot?.bar
	const change = bar ? formatChange(bar.close, previousClose, digits) : undefined
	const dayChange =
		bar && status.lastDayChange ? formatChange(bar.close, dayClose, digits) : undefined
	const title =
		status.title === 'ticker'
			? symbol
			: status.title === 'both'
				? `${symbol ?? ''} · ${description ?? ''}`
				: (description ?? symbol)
	const direction = bar ? (bar.close >= bar.open ? 'up' : 'down') : 'flat'

	const paneOf = (report: InstanceReport): number =>
		snapshot?.indicators.find((item) => item.instanceId === report.instanceId)?.pane ?? 0

	const row = (report: InstanceReport) => {
		const entries = snapshot?.indicators.find((item) => item.instanceId === report.instanceId)
		const failed = report.status !== 'ok'
		return (
			<div
				key={report.instanceId}
				className={cn(
					'group pointer-events-auto -mx-1 flex w-fit flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md px-1 transition-colors hover:bg-background/85 focus-within:bg-background/85',
					!report.visible && 'opacity-50',
				)}
			>
				{status.indicatorTitles && (
					<span className="font-sans font-medium text-foreground">
						{report.name || legend.missing}
						{status.indicatorInputs && report.summary && (
							<span className="text-muted-foreground"> ({report.summary})</span>
						)}
					</span>
				)}
				{failed && (
					<span className="font-sans text-destructive">
						{report.status === 'missing'
							? legend.missing
							: (report.message ?? legend.failed)}
					</span>
				)}
				{!failed &&
					status.indicatorValues &&
					entries?.entries.map((entry) => (
						<span key={entry.id} style={{ color: entry.color }}>
							{entry.value === undefined
								? '—'
								: formatPrice(entry.value, report.precision ?? digits)}
						</span>
					))}
				<span className="flex opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={report.visible ? legend.hide : legend.show}
						onClick={() => onToggle(report.instanceId)}
					>
						{report.visible ? <NkEye /> : <NkEyeOff />}
					</Button>
					{locked.has(report.instanceId) ? (
						<Button variant="ghost" size="icon-xs" aria-label={legend.locked} disabled>
							<NkLock />
						</Button>
					) : (
						<>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={legend.settings}
								onClick={() => onSettings(report.instanceId)}
							>
								<NkSettings />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={legend.remove}
								onClick={() => onRemove(report.instanceId)}
							>
								<NkClose />
							</Button>
						</>
					)}
				</span>
			</div>
		)
	}

	const overlays = reports.filter((report) => paneOf(report) === 0)
	const separate = reports.filter((report) => paneOf(report) > 0)

	return (
		<>
			<div
				className={cn(
					'pointer-events-none absolute top-2 left-2 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-1.5 font-data text-xs tabular-nums',
					!status.background && HALO,
					status.background && 'rounded-md px-1.5 py-1',
				)}
				style={
					status.background
						? {
								backgroundColor: `color-mix(in oklab, var(--background) ${String(status.backgroundOpacity)}%, transparent)`,
							}
						: undefined
				}
			>
				{symbol && (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
						<span className="flex items-center gap-2">
							{status.logo && (
								<InstrumentIcon
									instrument={{ symbol, type: instrumentType }}
									className="size-5"
								/>
							)}
							<span className="font-sans text-sm font-semibold tracking-tight text-foreground [font-stretch:112.5%]">
								{title}
							</span>
							<span className="font-sans text-xs text-muted-foreground">
								{timeframe}
								{source && (
									<span className="text-muted-foreground/70"> · {source}</span>
								)}
							</span>
							{status.marketStatus && (
								<span
									title={legend.market[marketStatus ?? 'unknown']}
									className={cn(
										'size-1.5 rounded-full ring-3',
										MARKET_DOT[marketStatus ?? 'unknown'],
									)}
								>
									<span className="sr-only">
										{legend.market[marketStatus ?? 'unknown']}
									</span>
								</span>
							)}
						</span>
						{bar && status.chartValues && (
							<span className={cn('flex flex-wrap gap-x-2.5', trendClass[direction])}>
								<Value label="O" value={formatPrice(bar.open, digits)} />
								<Value label="H" value={formatPrice(bar.high, digits)} />
								<Value label="L" value={formatPrice(bar.low, digits)} />
								<Value label="C" value={formatPrice(bar.close, digits)} />
							</span>
						)}
						{change && status.barChange && (
							<span className={trendClass[change.direction]}>{change.text}</span>
						)}
						{dayChange && (
							<span className={trendClass[dayChange.direction]}>
								<span className="text-muted-foreground">{legend.day} </span>
								{dayChange.text}
							</span>
						)}
						{loadingOlder && (
							<span className="flex items-center gap-1.5 font-sans text-muted-foreground">
								<span
									aria-hidden
									className="size-3 animate-spin rounded-full border-[1.5px] border-muted-foreground/30 border-t-muted-foreground motion-reduce:animate-none"
								/>
								{legend.loadingOlder}
							</span>
						)}
					</div>
				)}
				{symbol && spread && status.buySell && (
					<div className="flex w-fit items-stretch overflow-hidden rounded-md border border-border/80 bg-background font-sans [text-shadow:none]">
						<span className="flex min-w-24 flex-col bg-down/12 px-2 py-0.5 text-down">
							<span className="text-[13px] leading-4 font-semibold tabular-nums">
								{formatPrice(spread.sell, digits)}
							</span>
							<span className="text-[9px] leading-3 font-medium tracking-wider uppercase opacity-80">
								{legend.sell}
							</span>
						</span>
						<span className="flex items-center border-x border-border/80 px-1.5 text-[10px] text-muted-foreground tabular-nums">
							{formatPrice(
								Math.abs(spread.buy - spread.sell),
								Math.max(digits - 1, 2),
							)}
						</span>
						<span className="flex min-w-24 flex-col items-end bg-up/12 px-2 py-0.5 text-up">
							<span className="text-[13px] leading-4 font-semibold tabular-nums">
								{formatPrice(spread.buy, digits)}
							</span>
							<span className="text-[9px] leading-3 font-medium tracking-wider uppercase opacity-80">
								{legend.buy}
							</span>
						</span>
					</div>
				)}
				{!collapsed && bar && showVolume && status.volume && (
					<div className="flex gap-1.5">
						<span className="font-sans font-medium text-foreground">
							{legend.volume}
						</span>
						<span className={trendClass[direction]}>{formatVolume(bar.volume)}</span>
					</div>
				)}
				{!collapsed && overlays.map(row)}
				{symbol && (
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={collapsed ? legend.expand : legend.collapse}
						aria-expanded={!collapsed}
						onClick={() => setCollapsed((current) => !current)}
						className="pointer-events-auto -ml-1 h-5 w-6 self-start rounded-md text-muted-foreground hover:bg-background/85 hover:text-foreground"
					>
						<NkChevronUp
							className={cn(
								'transition-transform duration-200 ease-(--ease-out-strong)',
								collapsed && 'rotate-180',
							)}
						/>
					</Button>
				)}
			</div>
			{!collapsed &&
				separate.map((report) => (
					<div
						key={report.instanceId}
						className={cn(
							'pointer-events-none absolute left-2 z-10 font-data text-xs tabular-nums',
							HALO,
						)}
						style={{ top: (tops[paneOf(report)] ?? 0) + 6 }}
					>
						{row(report)}
					</div>
				))}
		</>
	)
}
