import { cn } from '$/cn'

import { formatBarTime, formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { useWorkbenchCopy } from '../locales'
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
		<span className="font-mono" style={color ? { color } : undefined}>
			{value}
		</span>
	</div>
)

export const DataWindowPanel = ({
	symbol,
	digits,
	reports,
	previousClose,
}: DataWindowPanelProps) => {
	const { dataWindow: copy } = useWorkbenchCopy()
	const snapshot = useCrosshair()
	const bar = snapshot?.bar
	const change = bar ? formatChange(bar.close, previousClose(bar.time), digits) : undefined
	return (
		<aside aria-label={copy.title} className="flex h-full w-72 shrink-0 flex-col border-l">
			<h2 className="border-b px-3 py-2 text-sm font-semibold">{copy.title}</h2>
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
