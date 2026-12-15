import type { Bar } from './bar'

export const heikinAshi = (bars: readonly Bar[]): Bar[] => {
	const result: Bar[] = []
	for (const [index, bar] of bars.entries()) {
		const close = (bar.open + bar.high + bar.low + bar.close) / 4
		const previous = result[index - 1]
		const open = previous ? (previous.open + previous.close) / 2 : (bar.open + bar.close) / 2
		result.push({
			time: bar.time,
			open,
			high: Math.max(bar.high, open, close),
			low: Math.min(bar.low, open, close),
			close,
			volume: bar.volume,
		})
	}
	return result
}
