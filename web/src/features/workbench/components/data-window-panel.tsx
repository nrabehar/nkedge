import { cn } from '$/cn'

import { formatBarTime, formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { workbenchCopy } from '../copy'
import { useCrosshair } from '../state/crosshair-store'

type DataWindowPanelProps = {
	symbol: string | undefined
	digits: number
	reports: readonly InstanceReport[]
	previousClose: (time: number) => number | undefined
}

const Row = ({ label, value, color }: { label: string; value: string; color?: string }) => (
	<div className="flex items-center justify-between gap-3 px-3 py-1 text-sm">
		<span className="text-muted-foreground">{label}</span>
		<span className="font-data" style={color ? { color } : undefined}>
			{value}
		</span>
	</div>
)

const LOG_LINES = 30

const LogList = ({ reports }: { reports: readonly InstanceReport[] }) => {
	const copy = workbenchCopy.dataWindow
	const lines = reports
		.flatMap((report) => report.traces.map((line) => ({ ...line, key: report.instanceId })))
		.toSorted((a, b) => b.time - a.time)
		.slice(0, LOG_LINES)
	if (lines.length === 0) return null
	return (
		<div className="max-h-48 overflow-y-auto border-b px-3 py-2 text-xs">
			<div className="pb-1 text-sm font-semibold">{copy.log}</div>
			{lines.map((line, index) => (
				<div
					key={`${line.key}-${line.time}-${index}`}
					className={cn(
						'font-data',
						line.level === 'error' && 'text-destructive',
						line.level === 'warn' && 'text-amber-500',
					)}
				>
					{formatBarTime(line.time)} {line.title}: {line.message}
				</div>
			))}
		</div>
	)
}

export const DataWindowPanel = ({
	symbol,
	digits,
	reports,
	previousClose,
}: DataWindowPanelProps) => {
	const copy = workbenchCopy.dataWindow
	const snapshot = useCrosshair()
	const bar = snapshot?.bar
	const change = bar ? formatChange(bar.close, previousClose(bar.time), digits) : undefined
	return (
		<aside aria-label={copy.title} className="flex h-full w-72 shrink-0 flex-col border-l">
			<h2 className="border-b px-3 py-2 text-sm font-semibold">{copy.title}</h2>
			<LogList reports={reports} />
			{!bar ? (
				<p className="p-4 text-sm text-muted-foreground">{copy.empty}</p>
			) : (
				<div className="min-h-0 flex-1 overflow-y-auto pb-2">
					<div className="border-b px-3 py-2 text-sm font-semibold">{symbol}</div>
					<Row label={copy.time} value={formatBarTime(bar.time)} />
					<Row label={copy.open} value={formatPrice(bar.open, digits)} />
					<Row label={copy.high} value={formatPrice(bar.high, digits)} />
					<Row label={copy.low} value={formatPrice(bar.low, digits)} />
					<Row label={copy.close} value={formatPrice(bar.close, digits)} />
					{change && (
						<Row
							label={copy.change}
							value={change.text}
							color={
								change.direction === 'up'
									? 'var(--color-up)'
									: change.direction === 'down'
										? 'var(--color-down)'
										: undefined
							}
						/>
					)}
					<Row label={copy.volume} value={formatVolume(bar.volume)} />
					{reports.map((report) => {
						const entries = snapshot?.indicators.find(
							(item) => item.instanceId === report.instanceId,
						)?.entries
						if (!entries || entries.length === 0) return null
						return (
							<div key={report.instanceId} className="mt-2 border-t pt-2">
								<div
									className={cn(
										'px-3 pb-1 text-sm font-semibold',
										!report.visible && 'opacity-50',
									)}
								>
									{report.name}
								</div>
								{entries.map((entry) => (
									<Row
										key={entry.id}
										label={entry.title}
										color={entry.color}
										value={
											entry.value === undefined
												? '—'
												: formatPrice(
														entry.value,
														report.precision ?? digits,
													)
										}
									/>
								))}
							</div>
						)
					})}
				</div>
			)}
		</aside>
	)
}
