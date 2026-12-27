export type LinePoint = { x: number; y: number }

export type LineShape = { path: string; min: number; max: number; last: LinePoint | null }

export const linePath = (values: readonly number[], width: number, height: number): LineShape => {
	if (values.length === 0) return { path: '', min: 0, max: 0, last: null }
	const min = Math.min(...values)
	const max = Math.max(...values)
	const span = max - min || 1
	const step = values.length > 1 ? width / (values.length - 1) : 0
	const points = values.map((value, index) => ({
		x: Math.round(index * step * 10) / 10,
		y: Math.round((height - ((value - min) / span) * height) * 10) / 10,
	}))
	return {
		path: points
			.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
			.join(' '),
		min,
		max,
		last: points.at(-1) ?? null,
	}
}
