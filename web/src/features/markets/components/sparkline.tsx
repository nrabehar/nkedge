import { cn } from '$/cn'

import { lineOf, pointsOf } from '../engine/chart-path'

const WIDTH = 112
const HEIGHT = 32

export const Sparkline = ({
	values,
	change,
	className,
}: {
	values: readonly number[]
	change: number | null
	className?: string
}) => {
	if (values.length < 2) return null
	const points = pointsOf(values, WIDTH, HEIGHT)
	return (
		<svg
			aria-hidden="true"
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			preserveAspectRatio="none"
			className={cn(
				'h-8 w-28',
				(change ?? 0) > 0
					? 'text-up'
					: (change ?? 0) < 0
						? 'text-down'
						: 'text-muted-foreground',
				className,
			)}
		>
			<path
				d={lineOf(points)}
				fill="none"
				stroke="currentColor"
				strokeWidth={1.5}
				strokeLinejoin="round"
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	)
}
