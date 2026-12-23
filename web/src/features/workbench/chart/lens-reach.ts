import type { CursorPoint } from './layer-types'

export const onCandle = (point: CursorPoint, reach: number): boolean =>
	point.top !== undefined &&
	point.bottom !== undefined &&
	point.y >= Math.min(point.top, point.bottom) - reach &&
	point.y <= Math.max(point.top, point.bottom) + reach
