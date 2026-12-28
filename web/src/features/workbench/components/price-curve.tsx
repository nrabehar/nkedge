import { cn } from '$/cn'

const WIDTH = 52
const HEIGHT = 22
const EDGE = 2

type Props = { values: readonly number[]; className?: string }

export const PriceCurve = ({ values, className }: Props) => {
	const low = Math.min(...values)
	const span = Math.max(...values) - low
	const points = values.map((value, index) => {
		const x = (index / (values.length - 1)) * WIDTH
		const share = span === 0 ? 0.5 : (value - low) / span
		return `${x.toFixed(1)},${(HEIGHT - EDGE - share * (HEIGHT - 2 * EDGE)).toFixed(1)}`
	})
	return (
		<svg
			aria-hidden="true"
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			className={cn('h-[22px] w-[52px] shrink-0', className)}
		>
			{values.length > 1 && (
				<polyline
					points={points.join(' ')}
					fill="none"
					stroke="currentColor"
					strokeWidth={1.25}
					strokeLinejoin="round"
				/>
			)}
		</svg>
	)
}
