import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { createTickCounter } from './live-ticks'

const bar = (time: number, close: number): Bar => ({
	time,
	open: 1,
	high: close,
	low: 0,
	close,
	volume: 1,
})

describe('tick counter', () => {
	it('counts the updates of the forming bar and forgets them on a new symbol', () => {
		const count = createTickCounter()
		expect(count([bar(10, 1), bar(20, 2)])).toEqual({})
		expect(count([bar(10, 1), bar(20, 3)])).toEqual({ 20000: 2 })
		expect(count([bar(10, 1), bar(20, 4)])).toEqual({ 20000: 3 })
		expect(count([bar(10, 1), bar(20, 4), bar(30, 5)])).toEqual({ 20000: 3 })
		expect(count([bar(10, 1), bar(20, 4), bar(30, 6)])).toEqual({ 20000: 3, 30000: 2 })
		expect(count([bar(99, 1), bar(120, 2)])).toEqual({})
	})
})
