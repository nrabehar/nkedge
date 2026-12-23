export const CELL_BARS = 48

export const cellId = (seriesId: string): string => `series-${seriesId}`

export const seriesName = (series: { symbol: string; resolution: string }): string =>
	`${series.symbol} · ${series.resolution}`

export type TracePoint = { x: number; y: number }

export type TraceShape = {
	line: string
	area: string
	head: TracePoint
}

const round = (value: number) => Math.round(value * 100) / 100

export const traceOf = (
	values: readonly number[],
	width: number,
	height: number,
	inset = 2,
): TraceShape | undefined => {
	if (values.length < 2) return undefined
	const low = Math.min(...values)
	const high = Math.max(...values)
	const span = high - low
	const step = width / (values.length - 1)
	const points = values.map((value, index) => ({
		x: round(index * step),
		y: round(
			span === 0 ? height / 2 : inset + (1 - (value - low) / span) * (height - inset * 2),
		),
	}))
	const line = points
		.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
		.join(' ')
	const head = points.at(-1) ?? { x: width, y: height / 2 }
	return { line, area: `${line} L${width} ${height} L0 ${height} Z`, head }
}

export type Movement = { first: number; last: number; high: number; low: number; ratio: number }

export const movementOf = (values: readonly number[]): Movement | undefined => {
	const first = values[0]
	const last = values.at(-1)
	if (first === undefined || last === undefined || values.length < 2) return undefined
	return {
		first,
		last,
		high: Math.max(...values),
		low: Math.min(...values),
		ratio: first === 0 ? 0 : (last - first) / first,
	}
}

const price = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 6 })

export const formatPrice = (value: number): string => price.format(value)

export const formatChange = (ratio: number): string =>
	`${ratio < 0 ? '−' : '+'}${Math.abs(ratio * 100).toFixed(2)}%`

export const fadeOf = (lagSeconds: number | null | undefined, stepSeconds: number | undefined) => {
	if (lagSeconds === null || lagSeconds === undefined || !stepSeconds) return 0
	const behind = lagSeconds / stepSeconds - 1
	return Math.min(1, Math.max(0, behind / 4))
}

export const pickMiddle = <T>(items: readonly T[]): T | undefined =>
	items[Math.floor((items.length - 1) / 2)]
