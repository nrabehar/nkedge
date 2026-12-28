import { useMemo, useRef, useState, type PointerEvent } from 'react'

import { cn } from '$/cn'

import { journalCopy } from '../copy'
import { curveShape, nearestSpot, type CurveShape } from '../engine/curve-shape'
import { formatMoney, formatStamp, toneOf } from '../engine/format'
import type { CurvePoint } from '../engine/results'

const copy = journalCopy.results
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

type BalanceChartProps = {
	points: readonly CurvePoint[]
	start: number
	startAt: string
	currency: string
}

const Plot = ({
	shape,
	at,
	className,
	dashed = false,
}: {
	shape: CurveShape
	at: number | undefined
	className: string
	dashed?: boolean
}) => {
	const spot = at === undefined ? undefined : shape.spots[at]
	return (
		<div className={cn('relative', className)}>
			<svg
				aria-hidden="true"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				className="absolute inset-0 size-full overflow-visible"
			>
				<path d={shape.area} fill="currentColor" opacity={0.1} />
				<line
					x1={0}
					x2={100}
					y1={shape.base}
					y2={shape.base}
					vectorEffect="non-scaling-stroke"
					className="stroke-border"
				/>
				<path
					d={shape.line}
					fill="none"
					stroke="currentColor"
					strokeWidth={dashed ? 1.5 : 2}
					strokeLinejoin="round"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
			{spot && (
				<>
					<span
						aria-hidden="true"
						className="absolute inset-y-0 w-px bg-muted-foreground/50"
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
	)
}

export const BalanceChart = ({ points, start, startAt, currency }: BalanceChartProps) => {
	const [at, setAt] = useState<number>()
	const pressed = useRef(false)
	const steps = useMemo(
		() => [{ at: startAt, id: '', balance: start, drawdown: 0 }, ...points],
		[points, start, startAt],
	)
	const shapes = useMemo(() => {
		const times = steps.map((step) => Date.parse(step.at))
		return {
			balance: curveShape(
				times,
				steps.map((step) => step.balance),
				start,
			),
			fall: curveShape(
				times,
				steps.map((step) => -step.drawdown),
				0,
			),
		}
	}, [steps, start])
	const last = steps.at(-1)
	const { balance, fall } = shapes
	if (!balance || !fall || !last) return null
	const shown = (at === undefined ? undefined : steps[at]) ?? last
	const change = shown.balance - start

	const move = (event: PointerEvent<HTMLInputElement>) => {
		const box = event.currentTarget.getBoundingClientRect()
		setAt(nearestSpot(balance.spots, ((event.clientX - box.left) / box.width) * 100))
	}

	return (
		<figure className="flex flex-col gap-3">
			<figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
				<span className="flex items-baseline gap-3">
					<span className="font-data text-lg font-medium tabular-nums">
						{formatMoney(shown.balance, currency)}
					</span>
					<span className={cn('font-data text-sm tabular-nums', toneOf(change))}>
						{formatMoney(change, currency, { signed: true })}
					</span>
				</span>
				<span className="text-sm text-muted-foreground tabular-nums">
					{formatStamp(shown.at)}
				</span>
			</figcaption>
			<div className="relative flex flex-col gap-4 rounded-md has-focus-visible:ring-2 has-focus-visible:ring-ring">
				<input
					type="range"
					min={0}
					max={steps.length - 1}
					value={at ?? steps.length - 1}
					aria-label={copy.curveLabel(
						day.format(new Date(startAt)),
						day.format(new Date(last.at)),
					)}
					aria-valuetext={`${formatStamp(shown.at)}, ${formatMoney(shown.balance, currency)}`}
					className="absolute inset-0 z-10 size-full cursor-crosshair touch-pan-y opacity-0"
					onPointerDown={(event) => {
						pressed.current = true
						move(event)
					}}
					onPointerUp={() => {
						pressed.current = false
					}}
					onPointerCancel={() => {
						pressed.current = false
					}}
					onPointerMove={move}
					onPointerLeave={() => setAt(undefined)}
					onChange={(event) => {
						if (!pressed.current) setAt(Number(event.target.value))
					}}
					onBlur={() => setAt(undefined)}
				/>
				<Plot
					shape={balance}
					at={at}
					className={cn('h-44', last.balance >= start ? 'text-up' : 'text-down')}
				/>
				<div className="flex flex-col gap-1.5">
					<p className="flex justify-between text-xs text-muted-foreground">
						<span>{copy.fall}</span>
						<span className="tabular-nums">
							{shown.drawdown > 0
								? formatMoney(-shown.drawdown, currency)
								: copy.noFall}
						</span>
					</p>
					<Plot shape={fall} at={at} dashed className="h-12 text-down" />
				</div>
			</div>
			<p
				aria-hidden="true"
				className="flex justify-between text-xs text-muted-foreground tabular-nums"
			>
				<span>{day.format(new Date(startAt))}</span>
				<span>{day.format(new Date(last.at))}</span>
			</p>
		</figure>
	)
}
