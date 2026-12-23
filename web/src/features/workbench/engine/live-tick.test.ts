import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { applyTick, applyTickCount, tickPrice } from './live-tick'

const bar = (time: number, close = 10): Bar => ({
	time,
	open: 10,
	high: 12,
	low: 9,
	close,
	volume: 5,
})

describe('applyTick', () => {
	it('updates the forming bar and stretches its range', () => {
		const result = applyTick([bar(0)], { time: 30_000, bid: 13, ask: 13.2 }, 'bid', 60)
		expect(result).toHaveLength(1)
		expect(result[0]).toMatchObject({ high: 13, low: 9, close: 13, open: 10, volume: 5 })
	})

	it('counts the received ticks into the volume and skips unchanged ones', () => {
		const counted = applyTick([bar(0)], { time: 30_000, bid: 10, ask: 10, count: 3 }, 'bid', 60)
		expect(counted[0]?.volume).toBe(8)
		const bars = [bar(0)]
		expect(applyTick(bars, { time: 30_000, bid: 10, ask: 10 }, 'bid', 60)).toBe(bars)
	})

	it('opens a new bar once the step has elapsed', () => {
		const result = applyTick([bar(0)], { time: 135_000, bid: 11, ask: 11 }, 'bid', 60)
		expect(result.map((item) => item.time)).toEqual([0, 120])
		expect(result[1]).toMatchObject({ open: 11, close: 11, volume: 0 })
	})

	it('ignores ticks older than the last bar and empty series', () => {
		const bars = [bar(120)]
		expect(applyTick(bars, { time: 60_000, bid: 1, ask: 1 }, 'bid', 60)).toBe(bars)
		expect(applyTick([], { time: 60_000, bid: 1, ask: 1 }, 'bid', 60)).toEqual([])
	})

	it('follows the end of a session bar and opens the next one on it', () => {
		const bars = [{ ...bar(0), end: 240 }]
		expect(applyTick(bars, { time: 239_000, bid: 11, ask: 11 }, 'bid', 240)).toHaveLength(1)
		const next = applyTick(bars, { time: 241_000, bid: 11, ask: 11 }, 'bid', 240)
		expect(next.map((item) => [item.time, item.end])).toEqual([
			[0, 240],
			[240, 480],
		])
	})

	it('opens the bar on the first tick after a closed market', () => {
		const bars = [{ ...bar(0), end: 240 }]
		const next = applyTick(bars, { time: 100_000_000, bid: 11, ask: 11 }, 'bid', 240)
		expect(next.at(-1)).toMatchObject({ time: 99_960, end: 100_200 })
	})

	it('picks the price side', () => {
		const tick = { time: 0, bid: 10, ask: 12 }
		expect(tickPrice(tick, 'bid')).toBe(10)
		expect(tickPrice(tick, 'ask')).toBe(12)
		expect(tickPrice(tick, 'mid')).toBe(11)
	})
})

const quote = (seconds: number, bid: number) => ({ time: seconds * 1000, bid, ask: bid + 0.1 })

describe('applyTickCount', () => {
	it('fills the forming tick bar until it holds the tick count', () => {
		const result = applyTickCount([{ ...bar(100), volume: 3 }], quote(101, 13), 'bid', 5)
		expect(result).toEqual([{ time: 100, open: 10, high: 13, low: 9, close: 13, volume: 4 }])
	})

	it('opens a new bar at the tick time once the count is reached', () => {
		const result = applyTickCount([bar(100)], quote(100.25, 11), 'bid', 5)
		expect(result.at(-1)).toEqual({
			time: 100.25,
			open: 11,
			high: 11,
			low: 11,
			close: 11,
			volume: 1,
		})
	})

	it('keeps bars strictly ordered when ticks share a millisecond', () => {
		const result = applyTickCount([{ ...bar(100.25), volume: 5 }], quote(100.25, 11), 'bid', 5)
		expect(result.at(-1)?.time).toBeCloseTo(100.251)
	})

	it('starts counting again at the start of a UTC day', () => {
		const result = applyTickCount([{ ...bar(86_399), volume: 1 }], quote(86_400, 11), 'bid', 5)
		expect(result).toHaveLength(2)
		expect(result.at(-1)?.time).toBe(86_400)
	})

	it('builds the first bar when no history exists yet', () => {
		expect(applyTickCount([], quote(50, 11), 'ask', 10)).toEqual([
			{ time: 50, open: 11.1, high: 11.1, low: 11.1, close: 11.1, volume: 1 },
		])
	})
})
