import { useId, useState } from 'react'

import { cn } from '$/cn'

import { nearestIndex } from '../engine/market'
import { formatPrice, traceOf } from '../engine/signal'

const WIDTH = 1000
const HEIGHT = 300
const INSET = 24

const moment = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	day: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
})
const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' })

type Point = { time: number; close: number }

const TICKS = [0.125, 0.375, 0.625, 0.875] as const

export const MarketChart = ({
	points,
	rising,
	className,
}: {
	points: readonly Point[]
	rising: boolean
	className?: string
}) => {
	const id = useId()
	const [hovered, setHovered] = useState<number>()
	const values = points.map((point) => point.close)
	const shape = traceOf(values, WIDTH, HEIGHT, INSET)
	if (!shape) return null
	const high = Math.max(...values)
	const low = Math.min(...values)
	const topOf = (value: number) =>
		high === low
			? 50
			: ((INSET + (1 - (value - low) / (high - low)) * (HEIGHT - INSET * 2)) / HEIGHT) * 100
	const leftOf = (index: number) => (index / (points.length - 1)) * 100
	const index = hovered === undefined ? points.length - 1 : Math.min(hovered, points.length - 1)
	const point = points[index]
	const first = values[0] ?? 0

	return (
		<div aria-hidden="true" className={cn('flex flex-col', className)}>
			<div
				className={cn(
					'relative min-h-0 flex-1 touch-pan-y',
					rising ? 'text-up' : 'text-down',
				)}
				onPointerMove={(event) => {
					const box = event.currentTarget.getBoundingClientRect()
					setHovered(nearestIndex((event.clientX - box.left) / box.width, points.length))
				}}
				onPointerLeave={() => setHovered(undefined)}
			>
				<svg
					viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
					preserveAspectRatio="none"
					className="absolute inset-0 size-full"
				>
					<defs>
						<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
							<stop offset="1" stopColor="currentColor" stopOpacity="0" />
						</linearGradient>
					</defs>
					<path d={shape.area} fill={`url(#${id})`} />
					<path
						d={shape.line}
						fill="none"
						stroke="currentColor"
						strokeWidth={1.75}
						strokeLinejoin="round"
						vectorEffect="non-scaling-stroke"
					/>
				</svg>
				<span
					className="absolute inset-x-0 border-t border-dashed border-muted-foreground/40"
					style={{ top: `${topOf(first)}%` }}
				/>
				{hovered !== undefined && (
					<span
						className="absolute inset-y-0 w-px bg-muted-foreground/50"
						style={{ left: `${leftOf(index)}%` }}
					/>
				)}
				{point && (
					<>
						<span
							className="absolute size-2.5 -translate-1/2 rounded-full bg-current ring-4 ring-current/20"
							style={{ left: `${leftOf(index)}%`, top: `${topOf(point.close)}%` }}
						/>
						{hovered !== undefined && (
							<span
								className={cn(
									'absolute top-2 flex flex-col rounded-md border bg-popover px-2.5 py-1.5 font-data text-xs whitespace-nowrap text-foreground shadow-lg',
									leftOf(index) > 60
										? '-translate-x-[calc(100%+0.75rem)]'
										: 'translate-x-3',
								)}
								style={{ left: `${leftOf(index)}%` }}
							>
								<span className="text-sm font-medium">
									{formatPrice(point.close)}
								</span>
								<span className="text-muted-foreground">
									{moment.format(point.time)}
								</span>
							</span>
						)}
					</>
				)}
			</div>
			<div className="flex justify-around border-t py-2 font-data text-xs text-muted-foreground">
				{TICKS.map((ratio) => {
					const tick = points[nearestIndex(ratio, points.length)]
					return <span key={ratio}>{tick && day.format(tick.time)}</span>
				})}
			</div>
		</div>
	)
}
