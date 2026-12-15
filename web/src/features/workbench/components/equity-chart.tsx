import { useMemo, useState } from 'react'

import type { Bar } from '../engine/bar'
import { formatMoney, formatPercent, formatStamp } from '../engine/format-stats'
import { useWorkbenchCopy } from '../locales'

type EquityChartProps = {
	equity: readonly number[]
	drawdown: readonly number[]
	bars: readonly Bar[]
	capital: number
}

const WIDTH = 1000
const TOP = 150
const GAP = 12
const BOTTOM = 48
const HEIGHT = TOP + GAP + BOTTOM

const path = (
	values: readonly number[],
	x: (index: number) => number,
	y: (value: number) => number,
) =>
	values
		.map(
			(value, index) =>
				`${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
		)
		.join(' ')

export const EquityChart = ({ equity, drawdown, bars, capital }: EquityChartProps) => {
	const { tester: copy } = useWorkbenchCopy()
	const [hover, setHover] = useState<number>()
	const count = equity.length

	const model = useMemo(() => {
		const first = bars[0]
		const hold =
			first && first.open > 0 ? bars.map((bar) => (capital * bar.close) / first.open) : []
		const all = [...equity, ...hold, capital].filter(Number.isFinite)
		const low = Math.min(...all)
		const high = Math.max(...all)
		const span = high - low || 1
		const x = (index: number) => (count <= 1 ? 0 : (index / (count - 1)) * WIDTH)
		const y = (value: number) => TOP - ((value - low) / span) * (TOP - 8) - 4
		const worst = Math.max(0.0001, ...drawdown)
		const drop = (value: number) => TOP + GAP + (value / worst) * (BOTTOM - 2)
		const area = `${path(drawdown, x, drop)} L${x(count - 1).toFixed(1)},${TOP + GAP} L0,${TOP + GAP} Z`
		return { hold, x, y, area, line: path(equity, x, y), holdLine: path(hold, x, y), worst }
	}, [equity, drawdown, bars, capital, count])

	if (count === 0) return null
	const shown = hover ?? count - 1
	const bar = bars[shown]

	return (
		<div className="relative min-h-0 flex-1">
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				preserveAspectRatio="none"
				role="img"
				aria-label={copy.chart.equity}
				className="size-full touch-none"
				onPointerMove={(event) => {
					const box = event.currentTarget.getBoundingClientRect()
					const ratio = (event.clientX - box.left) / box.width
					setHover(Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1)))))
				}}
				onPointerLeave={() => setHover(undefined)}
			>
				<line
					x1={0}
					x2={WIDTH}
					y1={model.y(capital)}
					y2={model.y(capital)}
					className="stroke-muted-foreground"
					strokeDasharray="4 4"
					strokeWidth={1}
					vectorEffect="non-scaling-stroke"
				/>
				{model.hold.length > 0 && (
					<path
						d={model.holdLine}
						fill="none"
						className="stroke-muted-foreground"
						strokeWidth={1.25}
						vectorEffect="non-scaling-stroke"
					/>
				)}
				<path
					d={model.line}
					fill="none"
					className="stroke-ring"
					strokeWidth={2}
					vectorEffect="non-scaling-stroke"
				/>
				<path d={model.area} className="fill-down/30" />
				{hover !== undefined && (
					<line
						x1={model.x(hover)}
						x2={model.x(hover)}
						y1={0}
						y2={HEIGHT}
						className="stroke-foreground/50"
						strokeWidth={1}
						vectorEffect="non-scaling-stroke"
					/>
				)}
			</svg>
			<dl className="pointer-events-none absolute top-1 left-2 flex flex-wrap gap-x-4 text-xs">
				<div className="flex gap-1">
					<dt className="text-muted-foreground">
						{bar ? formatStamp(bar.time * 1000) : ''}
					</dt>
				</div>
				<div className="flex gap-1">
					<dt className="text-ring">{copy.chart.equity}</dt>
					<dd>{formatMoney(equity[shown])}</dd>
				</div>
				{model.hold[shown] !== undefined && (
					<div className="flex gap-1">
						<dt className="text-muted-foreground">{copy.chart.buyAndHold}</dt>
						<dd>{formatMoney(model.hold[shown])}</dd>
					</div>
				)}
				<div className="flex gap-1">
					<dt className="text-down">{copy.chart.drawdown}</dt>
					<dd>{formatPercent(drawdown[shown])}</dd>
				</div>
			</dl>
		</div>
	)
}
