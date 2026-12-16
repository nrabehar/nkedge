import { describe, expect, it } from 'vitest'

import { evaluateEvents, evaluatePrice, initialCursor } from './alert-eval'
import type { Bar } from './bar'

const bar = (time: number, close: number, high = close, low = close): Bar => ({
	time,
	open: close,
	high,
	low,
	close,
	volume: 1,
})

const NOTHING = { seen: undefined, reference: undefined, firedBar: undefined }

describe('initial cursor', () => {
	it('starts from the last closed bar', () => {
		const bars = [bar(10, 1), bar(20, 2), bar(30, 3)]
		expect(initialCursor(bars, 'perBar')).toEqual({
			seen: 20,
			reference: 3,
			firedBar: undefined,
		})
		expect(initialCursor(bars, 'perBarClose')).toEqual({
			seen: 20,
			reference: 2,
			firedBar: undefined,
		})
	})

	it('handles a single bar and no bars', () => {
		expect(initialCursor([bar(10, 1)], 'once')).toEqual({
			seen: 9,
			reference: 1,
			firedBar: undefined,
		})
		expect(initialCursor([], 'once')).toEqual(NOTHING)
	})
})

describe('price alerts', () => {
	const up = { kind: 'price', level: 100, direction: 'up' } as const
	const down = { kind: 'price', level: 100, direction: 'down' } as const
	const both = { kind: 'price', level: 100, direction: 'crossing' } as const

	it('fires when the live price crosses the level and not before', () => {
		const cursor = { seen: 20, reference: 99, firedBar: undefined }
		const quiet = evaluatePrice(up, 'perBar', cursor, [bar(20, 99.5)])
		expect(quiet.fires).toEqual([])
		expect(quiet.cursor.reference).toBe(99.5)
		const crossed = evaluatePrice(up, 'perBar', quiet.cursor, [bar(20, 101)])
		expect(crossed.fires).toEqual([{ barTime: 20, text: undefined, direction: 'up' }])
		expect(crossed.cursor.firedBar).toBe(20)
	})

	it('ignores the other direction', () => {
		const cursor = { seen: 20, reference: 101, firedBar: undefined }
		expect(evaluatePrice(up, 'perBar', cursor, [bar(20, 99)]).fires).toEqual([])
		expect(evaluatePrice(down, 'perBar', cursor, [bar(20, 99)]).fires).toHaveLength(1)
		expect(evaluatePrice(both, 'perBar', cursor, [bar(20, 99)]).fires[0]?.direction).toBe(
			'down',
		)
	})

	it('catches a wick that crossed the level on a newer bar', () => {
		const cursor = { seen: 20, reference: 99, firedBar: undefined }
		const result = evaluatePrice(up, 'perBar', cursor, [bar(20, 99), bar(30, 99.5, 102, 99)])
		expect(result.fires).toHaveLength(1)
	})

	it('does not count the range of a bar that was already seen', () => {
		const cursor = { seen: 20, reference: 99, firedBar: undefined }
		const result = evaluatePrice(up, 'perBar', cursor, [bar(20, 99, 105, 98)])
		expect(result.fires).toEqual([])
	})

	it('fires once per bar in per-bar mode and again on the next bar', () => {
		const first = evaluatePrice(
			both,
			'perBar',
			{ seen: 20, reference: 99, firedBar: undefined },
			[bar(20, 101)],
		)
		expect(first.fires).toHaveLength(1)
		const back = evaluatePrice(both, 'perBar', first.cursor, [bar(20, 99)])
		expect(back.fires).toEqual([])
		const nextBar = evaluatePrice(both, 'perBar', back.cursor, [bar(20, 99), bar(30, 101)])
		expect(nextBar.fires).toHaveLength(1)
	})

	it('stops after the first fire in once mode', () => {
		const result = evaluatePrice(
			both,
			'once',
			{ seen: 20, reference: 99, firedBar: undefined },
			[bar(20, 101)],
		)
		expect(result.fires).toHaveLength(1)
		expect(result.disable).toBe(true)
	})

	it('only looks at closes of finished bars in bar-close mode', () => {
		const cursor = { seen: 10, reference: 99, firedBar: undefined }
		const wick = evaluatePrice(up, 'perBarClose', cursor, [
			bar(10, 99),
			bar(20, 99.5, 103, 99),
			bar(30, 99),
		])
		expect(wick.fires).toEqual([])
		expect(wick.cursor).toMatchObject({ seen: 20, reference: 99.5 })
		const closed = evaluatePrice(up, 'perBarClose', wick.cursor, [
			bar(20, 99.5),
			bar(30, 100.5),
			bar(40, 100),
		])
		expect(closed.fires).toEqual([{ barTime: 30, text: undefined, direction: 'up' }])
	})

	it('does nothing without bars', () => {
		expect(evaluatePrice(up, 'perBar', NOTHING, []).fires).toEqual([])
	})
})

describe('script alerts', () => {
	const bars = [bar(10, 1), bar(20, 2), bar(30, 3), bar(40, 4)]

	it('fires only for bars newer than the cursor', () => {
		const events = [
			{ bar: 0, text: 'A' },
			{ bar: 2, text: 'A' },
		]
		const result = evaluateEvents(events, 'perBar', { ...NOTHING, seen: 20 }, bars)
		expect(result.fires.map((fire) => fire.barTime)).toEqual([30])
		expect(result.cursor.seen).toBe(30)
	})

	it('waits for the bar to close in bar-close mode', () => {
		const events = [{ bar: 3, text: 'A' }]
		const early = evaluateEvents(events, 'perBarClose', { ...NOTHING, seen: 20 }, bars)
		expect(early.fires).toEqual([])
		expect(early.cursor.seen).toBe(30)
		const later = evaluateEvents(events, 'perBarClose', early.cursor, [...bars, bar(50, 5)])
		expect(later.fires.map((fire) => fire.barTime)).toEqual([40])
	})

	it('fires on the forming bar in per-bar mode, only once', () => {
		const events = [{ bar: 3, text: 'A' }]
		const first = evaluateEvents(events, 'perBar', { ...NOTHING, seen: 30 }, bars)
		expect(first.fires).toHaveLength(1)
		const again = evaluateEvents(events, 'perBar', first.cursor, bars)
		expect(again.fires).toEqual([])
	})

	it('keeps different alerts of the same bar apart and drops duplicates', () => {
		const events = [
			{ bar: 2, text: 'A' },
			{ bar: 2, text: 'B' },
			{ bar: 2, text: 'A' },
		]
		const result = evaluateEvents(events, 'perBar', { ...NOTHING, seen: 20 }, bars)
		expect(result.fires.map((fire) => fire.text)).toEqual(['A', 'B'])
	})

	it('stops after the first fire in once mode', () => {
		const events = [
			{ bar: 1, text: 'A' },
			{ bar: 2, text: 'A' },
		]
		const result = evaluateEvents(events, 'once', { ...NOTHING, seen: 5 }, bars)
		expect(result.fires).toHaveLength(1)
		expect(result.disable).toBe(true)
	})

	it('caps a burst of missed alerts', () => {
		const many = Array.from({ length: 60 }, (_, index) => bar(index + 1, index))
		const events = many.map((_item, index) => ({ bar: index, text: 'A' }))
		const result = evaluateEvents(events, 'perBar', { ...NOTHING, seen: 0 }, many)
		expect(result.fires).toHaveLength(20)
		expect(result.fires.at(-1)?.barTime).toBe(60)
	})
})
