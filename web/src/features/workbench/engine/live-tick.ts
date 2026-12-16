import type { Bar } from './bar'

export type PriceSide = 'bid' | 'ask' | 'mid'

export type LiveTick = { time: number; bid: number; ask: number }

export const tickPrice = (tick: LiveTick, side: PriceSide): number =>
	side === 'bid' ? tick.bid : side === 'ask' ? tick.ask : (tick.bid + tick.ask) / 2

export const applyTick = (
	bars: readonly Bar[],
	tick: LiveTick,
	side: PriceSide,
	step: number,
): readonly Bar[] => {
	const last = bars.at(-1)
	if (!last || step <= 0) return bars
	const seconds = Math.floor(tick.time / 1000)
	if (seconds < last.time) return bars
	const price = tickPrice(tick, side)
	if (seconds < last.time + step) {
		if (price === last.close && price <= last.high && price >= last.low) return bars
		const updated: Bar = {
			...last,
			high: Math.max(last.high, price),
			low: Math.min(last.low, price),
			close: price,
		}
		return [...bars.slice(0, -1), updated]
	}
	const time = last.time + Math.floor((seconds - last.time) / step) * step
	return [...bars, { time, open: price, high: price, low: price, close: price, volume: 0 }]
}
