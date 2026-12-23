import { cn } from '$/cn'

import type { CrosshairSnapshot, CursorPoint } from '../chart/layer-types'
import { onCandle } from '../chart/lens-reach'
import { formatChange, formatPrice, formatVolume } from '../engine/format'
import type { InstanceReport } from '../hooks/use-indicator-inputs'
import { workbenchCopy } from '../copy'

type CursorLensProps = {
	point: CursorPoint | undefined
	reach: number
	snapshot: CrosshairSnapshot | undefined
	reports: readonly InstanceReport[]
	previousClose: number | undefined
	digits: number
	showVolume: boolean
	timeText: string | undefined
	size: { width: number; height: number }
}

const OFFSET = 16
const FLIP_X = 0.6
const FLIP_Y = 0.55

const TREND = { up: 'text-up', down: 'text-down', flat: 'text-muted-foreground' } as const

const Row = ({ label, value, className }: { label: string; value: string; className?: string }) => (
	<>
		<dt className="text-muted-foreground">{label}</dt>
		<dd className={cn('text-right', className)}>{value}</dd>
	</>
)

export const CursorLens = ({
	point,
	reach,
	snapshot,
	reports,
	previousClose,
	digits,
	showVolume,
	timeText,
	size,
}: CursorLensProps) => {
	const bar = snapshot?.bar
	if (!point || point.pane !== 0 || !bar || snapshot.time === undefined) return null
	if (!onCandle(point, reach)) return null
	const copy = workbenchCopy.lens
	const change = formatChange(bar.close, previousClose, digits)
	const left = point.x > size.width * FLIP_X
	const above = point.y > size.height * FLIP_Y
	const overlays = reports.flatMap((report) => {
		const found = snapshot.indicators.find((item) => item.instanceId === report.instanceId)
		if (!found || found.pane !== 0 || !report.visible || report.status !== 'ok') return []
		return [{ report, entries: found.entries }]
	})
	return (
		<div
			aria-hidden
			className="pointer-events-none absolute top-0 left-0 z-30 w-max min-w-48 rounded-[4px] border bg-popover/95 px-2.5 py-2 text-[11px] text-popover-foreground shadow-[0_12px_32px_-16px_rgb(0_0_0/0.6)]"
			style={{
				transform: `translate(${left ? `calc(${String(point.x - OFFSET)}px - 100%)` : `${String(point.x + OFFSET)}px`}, ${above ? `calc(${String(point.y - OFFSET)}px - 100%)` : `${String(point.y + OFFSET)}px`})`,
			}}
		>
			<div className="mb-1.5 flex items-baseline justify-between gap-2">
				<span className="font-medium whitespace-nowrap text-muted-foreground">
					{timeText}
				</span>
				{change && (
					<span className={cn('font-data font-medium', TREND[change.direction])}>
						{change.text.split(' ')[1] ?? change.text}
					</span>
				)}
			</div>
			<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-data tabular-nums">
				<Row label={copy.open} value={formatPrice(bar.open, digits)} />
				<Row label={copy.high} value={formatPrice(bar.high, digits)} />
				<Row label={copy.low} value={formatPrice(bar.low, digits)} />
				<Row
					label={copy.close}
					value={formatPrice(bar.close, digits)}
					className={cn('font-medium', TREND[bar.close >= bar.open ? 'up' : 'down'])}
				/>
				{change && <Row label={copy.change} value={change.text.split(' ')[0] ?? ''} />}
				<Row label={copy.range} value={formatPrice(bar.high - bar.low, digits)} />
				{showVolume && <Row label={copy.volume} value={formatVolume(bar.volume)} />}
			</dl>
			{overlays.length > 0 && (
				<dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t pt-1.5 font-data tabular-nums">
					{overlays.map(({ report, entries }) => (
						<div key={report.instanceId} className="contents">
							<dt className="truncate font-sans text-muted-foreground">
								{report.name}
							</dt>
							<dd className="flex justify-end gap-2">
								{entries.map((entry) => (
									<span key={entry.id} style={{ color: entry.color }}>
										{entry.value === undefined
											? '—'
											: formatPrice(entry.value, report.precision ?? digits)}
									</span>
								))}
							</dd>
						</div>
					))}
				</dl>
			)}
		</div>
	)
}
