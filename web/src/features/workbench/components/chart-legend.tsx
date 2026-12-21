import {
	IconChevronUp,
	IconEye,
	IconEyeOff,
	IconLock,
	IconSettings,
	IconX,
} from '@tabler/icons-react'
import { useState } from 'react'

import { cn } from '$/cn'
import { Button } from '@ui/button'
import { InstrumentIcon } from '@ui/instrument-icon'

import type { CrosshairSnapshot } from '../chart/layer-types'
import { formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import type { Spread } from '../hooks/use-spread'
import { infoOf } from '../engine/resolutions'
import { useWorkbenchCopy } from '../locales'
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
	open: 'bg-up',
	closed: 'bg-down',
	unknown: 'bg-muted-foreground',
} as const

const trendClass = { up: 'text-up', down: 'text-down', flat: 'text-muted-foreground' } as const

const Value = ({ label, value }: { label: string; value: string }) => (
	<span className="inline-flex gap-1">
		<span className="text-muted-foreground">{label}</span>
		<span>{value}</span>
	</span>
)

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
	const { legend } = useWorkbenchCopy()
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
					'group pointer-events-auto flex flex-wrap items-center gap-x-2 gap-y-0.5',
					!report.visible && 'opacity-50',
				)}
			>
				{status.indicatorTitles && (
					<span className="font-sans font-medium">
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
						{report.visible ? <IconEye /> : <IconEyeOff />}
					</Button>
					{locked.has(report.instanceId) ? (
						<Button variant="ghost" size="icon-xs" aria-label={legend.locked} disabled>
							<IconLock />
						</Button>
					) : (
						<>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={legend.settings}
								onClick={() => onSettings(report.instanceId)}
							>
								<IconSettings />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								aria-label={legend.remove}
								onClick={() => onRemove(report.instanceId)}
							>
								<IconX />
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
					'pointer-events-none absolute top-2 left-2 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-1 font-mono text-xs',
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
						{status.logo && (
							<InstrumentIcon
								instrument={{ symbol, type: instrumentType }}
								className="size-5"
							/>
						)}
						<span className="font-sans text-[15px] font-medium">
							{title} · {timeframe}
							{source && ` · ${source}`}
						</span>
						{status.marketStatus && (
							<span
								title={legend.market[marketStatus ?? 'unknown']}
								className={cn(
									'size-2 rounded-full',
									MARKET_DOT[marketStatus ?? 'unknown'],
								)}
							>
								<span className="sr-only">
									{legend.market[marketStatus ?? 'unknown']}
								</span>
							</span>
						)}
						{bar && status.chartValues && (
							<span className={cn('flex flex-wrap gap-x-2', trendClass[direction])}>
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
							<span className="font-sans text-muted-foreground">
								{legend.loadingOlder}
							</span>
						)}
					</div>
				)}
				{symbol && spread && status.buySell && (
					<div className="flex items-center gap-1.5 font-sans">
						<span className="flex w-24 flex-col rounded border border-down px-2 py-0.5 text-down">
							<span className="text-sm leading-4 font-medium">
								{formatPrice(spread.sell, digits)}
							</span>
							<span className="text-[10px] leading-3 uppercase">{legend.sell}</span>
						</span>
						<span className="text-[11px] text-muted-foreground">
							{formatPrice(
								Math.abs(spread.buy - spread.sell),
								Math.max(digits - 1, 2),
							)}
						</span>
						<span className="flex w-24 flex-col rounded border border-primary px-2 py-0.5 text-primary">
							<span className="text-sm leading-4 font-medium">
								{formatPrice(spread.buy, digits)}
							</span>
							<span className="text-[10px] leading-3 uppercase">{legend.buy}</span>
						</span>
					</div>
				)}
				{!collapsed && bar && showVolume && status.volume && (
					<div className="text-muted-foreground">
						{legend.volume}{' '}
						<span className="text-foreground">{formatVolume(bar.volume)}</span>
					</div>
				)}
				{!collapsed && overlays.map(row)}
				{symbol && (
					<Button
						variant="secondary"
						size="icon-xs"
						aria-label={collapsed ? legend.expand : legend.collapse}
						aria-expanded={!collapsed}
						onClick={() => setCollapsed((current) => !current)}
						className="pointer-events-auto mt-0.5 h-5 w-7 self-start"
					>
						<IconChevronUp
							className={cn('transition-transform', collapsed && 'rotate-180')}
						/>
					</Button>
				)}
			</div>
			{!collapsed &&
				separate.map((report) => (
					<div
						key={report.instanceId}
						className="pointer-events-none absolute left-2 z-10 font-mono text-xs"
						style={{ top: (tops[paneOf(report)] ?? 0) + 6 }}
					>
						{row(report)}
					</div>
				))}
		</>
	)
}
