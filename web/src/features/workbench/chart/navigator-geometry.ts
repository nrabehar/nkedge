import type { LogicalRange } from './view-range'

export type Brush = { left: number; right: number }

export const sampleCloses = (closes: readonly number[], slots: number): number[] => {
	if (closes.length <= slots || slots < 2) return [...closes]
	return Array.from({ length: slots }, (_, slot) => {
		const index = Math.round((slot / (slots - 1)) * (closes.length - 1))
		return closes[index] ?? 0
	})
}

const linePoints = (values: readonly number[], width: number, height: number): string[] => {
	const low = Math.min(...values)
	const high = Math.max(...values)
	const span = high - low || 1
	const step = width / (values.length - 1)
	return values.map(
		(value, index) =>
			`${(index * step).toFixed(1)},${(height - ((value - low) / span) * height).toFixed(1)}`,
	)
}

const drawable = (values: readonly number[], width: number, height: number): boolean =>
	values.length > 1 && width > 0 && height > 0

export const areaPath = (values: readonly number[], width: number, height: number): string =>
	drawable(values, width, height)
		? `M0,${String(height)} L${linePoints(values, width, height).join(' L')} L${String(width)},${String(height)} Z`
		: ''

export const linePath = (values: readonly number[], width: number, height: number): string =>
	drawable(values, width, height) ? `M${linePoints(values, width, height).join(' L')}` : ''

export const brushOf = (range: LogicalRange, count: number, width: number): Brush => {
	const last = Math.max(count - 1, 1)
	const clamp = (value: number) => Math.min(Math.max(value, 0), width)
	return {
		left: clamp((range.from / last) * width),
		right: clamp((range.to / last) * width),
	}
}

export const rangeOf = (brush: Brush, count: number, width: number): LogicalRange => {
	const last = Math.max(count - 1, 1)
	return { from: (brush.left / width) * last, to: (brush.right / width) * last }
}

export const movedBrush = (brush: Brush, delta: number, width: number): Brush => {
	const size = brush.right - brush.left
	const left = Math.min(Math.max(brush.left + delta, -size / 2), width - size / 2)
	return { left, right: left + size }
}
