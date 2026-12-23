import type { Bar } from './bar'
import { brickSize } from './brick-size'

export const DEFAULT_REVERSAL_BOXES = 3

const MAX_BARS_PER_TICK = 500

type Segment = {
	open: number
	close: number
	time: number
	volume: number
	high?: number
	low?: number
}

const spread = (segments: readonly Segment[]): Bar[] => {
	let last = Number.NEGATIVE_INFINITY
	return segments.map((segment) => {
		last = Math.max(segment.time, last + 1)
		return {
			time: last,
			open: segment.open,
			high: segment.high ?? Math.max(segment.open, segment.close),
			low: segment.low ?? Math.min(segment.open, segment.close),
			close: segment.close,
			volume: segment.volume,
		}
	})
}

const path = (bar: Bar): number[] =>
	bar.close >= bar.open
		? [bar.open, bar.low, bar.high, bar.close]
		: [bar.open, bar.high, bar.low, bar.close]

export const rangeBars = (bars: readonly Bar[], size = brickSize(bars)): Bar[] => {
	const first = bars[0]
	if (!first || size <= 0) return []
	const segments: Segment[] = []
	let open = first.open
	let high = open
	let low = open
	let volume = 0
	for (const bar of bars) {
		volume += bar.volume
		for (const price of path(bar)) {
			high = Math.max(high, price)
			low = Math.min(low, price)
			let guard = 0
			while (high - low >= size && guard < MAX_BARS_PER_TICK) {
				guard += 1
				const up = price - low >= size
				const close = up ? low + size : high - size
				segments.push({
					open,
					close,
					time: bar.time,
					volume,
					high: up ? close : high,
					low: up ? low : close,
				})
				volume = 0
				open = close
				high = Math.max(close, price)
				low = Math.min(close, price)
			}
		}
	}
	return spread(segments)
}

export const kagi = (bars: readonly Bar[], size = brickSize(bars) * 2): Bar[] => {
	const first = bars[0]
	if (!first || size <= 0) return []
	const segments: Segment[] = []
	let start = first.close
	let end = first.close
	let direction = 0
	let time = first.time
	let volume = 0
	for (const bar of bars.slice(1)) {
		const close = bar.close
		volume += bar.volume
		if (direction >= 0 && close > end) {
			end = close
			direction = 1
			time = bar.time
		} else if (direction <= 0 && close < end) {
			end = close
			direction = -1
			time = bar.time
		} else if (direction === 1 && close <= end - size) {
			segments.push({ open: start, close: end, time, volume })
			start = end
			end = close
			direction = -1
			time = bar.time
			volume = 0
		} else if (direction === -1 && close >= end + size) {
			segments.push({ open: start, close: end, time, volume })
			start = end
			end = close
			direction = 1
			time = bar.time
			volume = 0
		}
	}
	if (direction !== 0) segments.push({ open: start, close: end, time, volume })
	return spread(segments)
}

export const pointFigure = (
	bars: readonly Bar[],
	box = brickSize(bars),
	reversal = DEFAULT_REVERSAL_BOXES,
): Bar[] => {
	const first = bars[0]
	if (!first || box <= 0) return []
	const snap = (value: number) => Math.round(value / box) * box
	const columns: Segment[] = []
	let direction = 0
	let top = snap(first.close)
	let bottom = top
	let time = first.time
	let volume = 0
	const flush = () => {
		if (direction === 0) return
		columns.push(
			direction > 0
				? { open: bottom, close: top, time, volume }
				: { open: top, close: bottom, time, volume },
		)
		volume = 0
	}
	for (const bar of bars.slice(1)) {
		const price = snap(bar.close)
		volume += bar.volume
		if (direction >= 0 && price >= top + box) {
			top = price
			direction = 1
			time = bar.time
		} else if (direction <= 0 && price <= bottom - box) {
			bottom = price
			direction = -1
			time = bar.time
		} else if (direction === 1 && price <= top - box * reversal) {
			flush()
			const base = top - box
			top = base
			bottom = price
			direction = -1
			time = bar.time
		} else if (direction === -1 && price >= bottom + box * reversal) {
			flush()
			const base = bottom + box
			bottom = base
			top = price
			direction = 1
			time = bar.time
		}
	}
	flush()
	return spread(columns)
}
