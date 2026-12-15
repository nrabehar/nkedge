import { IconEye, IconEyeOff, IconSettings, IconX } from '@tabler/icons-react'

import { cn } from '$/cn'
import { Button } from '@ui/button'

import type { CrosshairSnapshot } from '../chart/workbench-layer'
import { formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { useWorkbenchCopy } from '../locales'

type ChartLegendProps = {
	symbol: string | undefined
	resolution: string
	digits: number
	snapshot: CrosshairSnapshot | undefined
	previousClose: number | undefined
	showVolume: boolean
	reports: readonly InstanceReport[]
	tops: readonly number[]
	loadingOlder: boolean
	onToggle: (instanceId: string) => void
	onSettings: (instanceId: string) => void
	onRemove: (instanceId: string) => void
}

const trendClass = { up: 'text-up', down: 'text-down', flat: 'text-muted-foreground' } as const

const Value = ({ label, value }: { label: string; value: string }) => (
	<span className="inline-flex gap-1">
		<span className="text-muted-foreground">{label}</span>
		<span>{value}</span>
	</span>
)

export const ChartLegend = ({
	symbol,
	resolution,
	digits,
	snapshot,
	previousClose,
	showVolume,
	reports,
	tops,
	loadingOlder,
	onToggle,
	onSettings,
	onRemove,
}: ChartLegendProps) => {
	const { legend } = useWorkbenchCopy()
	const bar = snapshot?.bar
	const change = bar ? formatChange(bar.close, previousClose, digits) : undefined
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
				<span className="font-sans font-medium">
					{report.name || legend.missing}
					{report.summary && (
						<span className="text-muted-foreground"> ({report.summary})</span>
					)}
				</span>
				{failed && (
					<span className="font-sans text-destructive">
						{report.status === 'missing'
							? legend.missing
							: (report.message ?? legend.failed)}
					</span>
				)}
				{!failed &&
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
				</span>
			</div>
		)
	}

	const overlays = reports.filter((report) => paneOf(report) === 0)
	const separate = reports.filter((report) => paneOf(report) > 0)

	return (
		<>
			<div className="pointer-events-none absolute top-2 left-2 z-10 flex max-w-[calc(100%-5rem)] flex-col gap-1 font-mono text-xs">
				{symbol && (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
						<span className="font-sans text-sm font-semibold">
							{symbol} · {resolution}
						</span>
						{bar && (
							<span className={cn('flex flex-wrap gap-x-2', trendClass[direction])}>
								<Value label="O" value={formatPrice(bar.open, digits)} />
								<Value label="H" value={formatPrice(bar.high, digits)} />
								<Value label="L" value={formatPrice(bar.low, digits)} />
								<Value label="C" value={formatPrice(bar.close, digits)} />
								{change && (
									<span className={trendClass[change.direction]}>
										{change.text}
									</span>
								)}
							</span>
						)}
						{loadingOlder && (
							<span className="font-sans text-muted-foreground">
								{legend.loadingOlder}
							</span>
						)}
					</div>
				)}
				{bar && showVolume && (
					<div className="text-muted-foreground">
						{legend.volume}{' '}
						<span className="text-foreground">{formatVolume(bar.volume)}</span>
					</div>
				)}
				{overlays.map(row)}
			</div>
			{separate.map((report) => (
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
