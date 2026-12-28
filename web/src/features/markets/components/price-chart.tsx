import { useState, type PointerEvent } from 'react'

import { cn } from '$/cn'
import { Segmented } from '@ui/segmented'

import { PERIODS, type Metrics, type Period } from '../api/schemas'
import { marketsCopy as copy } from '../copy'
import { lineOf, nearestIndex, pointsOf } from '../engine/chart-path'
import { priceText } from '../engine/numbers'

const WIDTH = 800
const HEIGHT = 200

export const PriceChart = ({
	metrics,
	period,
	change,
	onPeriod,
}: {
	metrics: Metrics & { sparks: Record<Period, number[]> }
	period: Period
	change: number | null
	onPeriod: (period: Period) => void
}) => {
	const [hovered, setHovered] = useState<number>()
	const values = metrics.sparks[period]
	const points = pointsOf(values, WIDTH, HEIGHT, 8)
	const point = hovered === undefined ? undefined : points[hovered]
	const value = hovered === undefined ? undefined : values[hovered]
	const follow = (event: PointerEvent<HTMLDivElement>) => {
		const box = event.currentTarget.getBoundingClientRect()
		setHovered(nearestIndex((event.clientX - box.left) / box.width, values.length))
	}
	return (
		<section
			aria-label={copy.detail.priceTitle}
			className="flex flex-col gap-4 rounded-xl border bg-card p-5"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="no-scrollbar max-w-full overflow-x-auto">
					<Segmented
						label={copy.period}
						value={period}
						options={PERIODS.map((item) => ({
							value: item,
							label: copy.periods[item],
						}))}
						onChange={onPeriod}
						className="min-w-max"
					/>
				</div>
				{values.length > 1 && (
					<p className="flex gap-4 text-sm text-muted-foreground">
						<span>
							{copy.detail.low}{' '}
							<span className="font-data text-foreground tabular-nums">
								{priceText(Math.min(...values))}
							</span>
						</span>
						<span>
							{copy.detail.high}{' '}
							<span className="font-data text-foreground tabular-nums">
								{priceText(Math.max(...values))}
							</span>
						</span>
					</p>
				)}
			</div>
			{values.length < 2 ? (
				<p className="text-sm text-muted-foreground">{copy.noAdvice}</p>
			) : (
				<div
					className="relative h-44 touch-pan-y"
					onPointerMove={follow}
					onPointerDown={follow}
					onPointerLeave={() => setHovered(undefined)}
				>
					<svg
						aria-hidden="true"
						viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
						preserveAspectRatio="none"
						className={cn(
							'size-full overflow-visible',
							(change ?? 0) >= 0 ? 'text-up' : 'text-down',
						)}
					>
						<path
							d={`${lineOf(points)}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
							fill="currentColor"
							opacity={0.08}
						/>
						<path
							d={lineOf(points)}
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
							strokeLinejoin="round"
							vectorEffect="non-scaling-stroke"
						/>
					</svg>
					{point && value !== undefined && (
						<>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute inset-y-0 w-px bg-foreground/30"
								style={{ left: `${(point.x / WIDTH) * 100}%` }}
							/>
							<span
								className="pointer-events-none absolute -top-2 rounded-md bg-foreground px-2 py-1 font-data text-xs whitespace-nowrap text-background tabular-nums"
								style={{
									left: `${(point.x / WIDTH) * 100}%`,
									transform: `translateX(${-(point.x / WIDTH) * 100}%)`,
								}}
							>
								{priceText(value)}
							</span>
						</>
					)}
				</div>
			)}
		</section>
	)
}
