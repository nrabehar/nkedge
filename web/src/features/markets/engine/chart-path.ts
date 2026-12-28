export type Point = { x: number; y: number }

export const pointsOf = (
	values: readonly number[],
	width: number,
	height: number,
	margin = 2,
): Point[] => {
	const low = Math.min(...values)
	const span = Math.max(...values) - low
	const step = values.length > 1 ? width / (values.length - 1) : 0
	const inner = height - margin * 2
	return values.map((value, index) => ({
		x: index * step,
		y: margin + (span === 0 ? inner / 2 : inner * (1 - (value - low) / span)),
	}))
}

export const lineOf = (points: readonly Point[]): string =>
	points
		.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
		.join('')

export const nearestIndex = (share: number, count: number): number =>
	Math.min(count - 1, Math.max(0, Math.round(share * (count - 1))))
