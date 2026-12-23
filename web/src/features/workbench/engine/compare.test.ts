import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { compareLines, rebase } from './compare'

const bar = (time: number, close: number): Bar => ({
	time,
	open: close,
	high: close,
	low: close,
	close,
	volume: 1,
})

describe('rebase', () => {
	it('scales the other series so both start at the same price', () => {
		const main = [bar(60, 100), bar(120, 110), bar(180, 120)]
		const other = [bar(60, 2), bar(120, 3), bar(180, 4)]
		expect(rebase(main, other)).toEqual([
			{ time: 60, value: 100 },
			{ time: 120, value: 150 },
			{ time: 180, value: 200 },
		])
	})
	it('anchors on the first shared time', () => {
		const main = [bar(60, 100), bar(120, 100)]
		const other = [bar(120, 4), bar(180, 8)]
		expect(rebase(main, other)).toEqual([{ time: 120, value: 100 }])
	})
	it('drops points outside the main range', () => {
		const main = [bar(120, 10), bar(180, 10)]
		const other = [bar(60, 1), bar(120, 1), bar(180, 2), bar(240, 3)]
		expect(rebase(main, other).map((point) => point.time)).toEqual([120, 180])
	})
	it('returns nothing without overlap or data', () => {
		expect(rebase([], [bar(60, 1)])).toEqual([])
		expect(rebase([bar(60, 1)], [bar(120, 1)])).toEqual([])
		expect(rebase([bar(60, 1)], [bar(60, 0)])).toEqual([])
	})
})

describe('compareLines', () => {
	it('builds a colored line per loaded item and skips pending ones', () => {
		const main = [bar(60, 10), bar(120, 20)]
		const loaded = new Map([['a', [bar(60, 1), bar(120, 2)]]])
		const lines = compareLines(
			main,
			[
				{ id: 'a', symbol: 'AAA' },
				{ id: 'b', symbol: 'BBB' },
			],
			loaded,
			['#f59e0b'],
		)
		expect(lines).toHaveLength(1)
		expect(lines[0]).toMatchObject({ id: 'a', symbol: 'AAA' })
		expect(lines[0]?.color).toMatch(/^#/)
	})
})
