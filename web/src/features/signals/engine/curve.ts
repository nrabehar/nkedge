import type { CurvePoint } from '../api/signals-api'

export type CurveShape = {
	line: string
	area: string
	zero: number
	low: number
	high: number
	spots: { x: number; y: number; point: CurvePoint }[]
}

const TOP = 4
const HEIGHT = 92

export const curveShape = (points: readonly CurvePoint[]): CurveShape | undefined => {
	const first = points[0]
	const last = points.at(-1)
	if (!first || !last || points.length < 2) return undefined
	const values = points.map((point) => point.percent)
	const low = Math.min(0, ...values)
	const high = Math.max(0, ...values)
	const span = high - low || 1
	const time = last.time - first.time || 1
	const place = (percent: number): number => TOP + ((high - percent) / span) * HEIGHT
	const spots = points.map((point) => ({
		x: ((point.time - first.time) / time) * 100,
		y: place(point.percent),
		point,
	}))
	const zero = place(0)
	const line = spots
		.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
		.join(' ')
	return { line, area: `${line} L100 ${zero} L0 ${zero} Z`, zero, low, high, spots }
}

export const nearestSpot = (shape: CurveShape, x: number): CurveShape['spots'][number] =>
	shape.spots.reduce((best, spot) => (Math.abs(spot.x - x) < Math.abs(best.x - x) ? spot : best))
