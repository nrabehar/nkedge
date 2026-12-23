import type { Bar } from './bar'

export type PriceSide = 'bid' | 'ask' | 'mid'

export type LiveTick = { time: number; bid: number; ask: number; count?: number }

const SESSION_OPEN_SNAP = 60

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
	const count = tick.count ?? 0
	const boundary = last.end ?? last.time + step
	if (seconds < boundary) {
		if (count === 0 && price === last.close && price <= last.high && price >= last.low)
			return bars
		const updated: Bar = {
			...last,
			high: Math.max(last.high, price),
			low: Math.min(last.low, price),
			close: price,
			volume: last.volume + count,
		}
		return [...bars.slice(0, -1), updated]
	}
	const session = last.end !== undefined
	const time = session
		? seconds - boundary < step
			? boundary
			: Math.floor(seconds / SESSION_OPEN_SNAP) * SESSION_OPEN_SNAP
		: last.time + Math.floor((seconds - last.time) / step) * step
	const opened: Bar = { time, open: price, high: price, low: price, close: price, volume: count }
	return [...bars, session ? { ...opened, end: time + step } : opened]
}

const DAY = 86_400
const TICK_GAP = 0.001

export const applyTickCount = (
	bars: readonly Bar[],
	tick: LiveTick,
	side: PriceSide,
	ticks: number,
): readonly Bar[] => {
	const price = tickPrice(tick, side)
	const at = tick.time / 1000
	const last = bars.at(-1)
	if (last && last.volume < ticks && Math.floor(at / DAY) <= Math.floor(last.time / DAY)) {
		const updated: Bar = {
			...last,
			high: Math.max(last.high, price),
			low: Math.min(last.low, price),
			close: price,
			volume: last.volume + 1,
		}
		return [...bars.slice(0, -1), updated]
	}
	const time = last ? Math.max(at, last.time + TICK_GAP) : at
	return [...bars, { time, open: price, high: price, low: price, close: price, volume: 1 }]
}
