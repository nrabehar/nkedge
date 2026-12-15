import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { mergeBars } from './merge-bars'

const bar = (time: number, close: number): Bar => ({
	time,
	open: close,
	high: close,
	low: close,
	close,
	volume: 1,
})

describe('mergeBars', () => {
	it('keeps the order and prefers incoming bars at the same time', () => {
		const merged = mergeBars([bar(2, 1), bar(3, 1)], [bar(1, 5), bar(3, 9)])
		expect(merged.map((item) => [item.time, item.close])).toEqual([
			[1, 5],
			[2, 1],
			[3, 9],
		])
	})

	it('returns a copy when nothing is incoming', () => {
		const current = [bar(1, 1)]
		const merged = mergeBars(current, [])
		expect(merged).toEqual(current)
		expect(merged).not.toBe(current)
	})
})
