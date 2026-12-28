import { useState } from 'react'

import { cn } from '$/cn'

import type { CurvePoint } from '../api/signals-api'
import { signalsCopy } from '../copy'
import { curveShape, nearestSpot } from '../engine/curve'
import { formatPercent, toneOf } from '../engine/signal-format'

const copy = signalsCopy.curve
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

type ResultCurveProps = { points: readonly CurvePoint[]; className?: string }

export const ResultCurve = ({ points, className }: ResultCurveProps) => {
	const [at, setAt] = useState<number>()
	const shape = curveShape(points)
	const first = points[0]
	const last = points.at(-1)
	if (!shape || !first || !last) return null
	const spot = at === undefined ? undefined : nearestSpot(shape, at)
	const shown = spot?.point ?? last
	return (
		<figure className="flex flex-col gap-2">
			<figcaption className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
				<span>{day.format(shown.time)}</span>
				<span className={cn('font-data font-medium', toneOf(shown.percent))}>
					{formatPercent(shown.percent)}
				</span>
			</figcaption>
			<div
				role="img"
				aria-label={copy.label(
					day.format(first.time),
					day.format(last.time),
					formatPercent(last.percent),
					formatPercent(shape.low),
				)}
				className={cn('relative h-40 touch-pan-y', toneOf(last.percent), className)}
				onPointerMove={(event) => {
					const box = event.currentTarget.getBoundingClientRect()
					setAt(((event.clientX - box.left) / box.width) * 100)
				}}
				onPointerLeave={() => setAt(undefined)}
			>
				<svg
					aria-hidden="true"
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					className="absolute inset-0 size-full overflow-visible"
				>
					<path d={shape.area} fill="currentColor" opacity={0.08} />
					<line
						x1={0}
						x2={100}
						y1={shape.zero}
						y2={shape.zero}
						vectorEffect="non-scaling-stroke"
						className="stroke-border"
					/>
					<path
						d={shape.line}
						fill="none"
						stroke="currentColor"
						strokeWidth={2}
						strokeLinejoin="round"
						vectorEffect="non-scaling-stroke"
					/>
				</svg>
				{spot && (
					<>
						<span
							aria-hidden="true"
							className="absolute inset-y-0 w-px bg-muted-foreground/40"
							style={{ left: `${spot.x}%` }}
						/>
						<span
							aria-hidden="true"
							className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-current"
							style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
						/>
					</>
				)}
			</div>
			<p
				aria-hidden="true"
				className="flex justify-between text-xs text-muted-foreground tabular-nums"
			>
				<span>{day.format(first.time)}</span>
				<span>{day.format(last.time)}</span>
			</p>
		</figure>
	)
}
