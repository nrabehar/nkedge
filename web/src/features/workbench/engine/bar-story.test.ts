import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { barStory } from './bar-story'

const quiet = (index: number): Bar => ({
	time: index * 60,
	open: 100,
	high: 101,
	low: 99,
	close: 100,
	volume: 100,
})

const series = (last: Partial<Bar>, count = 40): Bar[] => [
	...Array.from({ length: count }, (_, index) => quiet(index)),
	{ ...quiet(count), ...last },
]

describe('barStory', () => {
	it('compares a candle with the ones before it', () => {
		const bars = series({ high: 108, close: 107, volume: 300 })
		const story = barStory(bars, 40 * 60)
		expect(story).toMatchObject({
			direction: 'up',
			size: 'huge',
			timesUsual: 4.5,
			volumeTimes: 3,
			brokeAbove: 40,
			brokeBelow: undefined,
			since: undefined,
		})
		expect(story?.percent).toBeCloseTo(7)
	})

	it('claims nothing about size without enough candles before', () => {
		const story = barStory(series({}, 5), 5 * 60)
		expect(story?.size).toBeUndefined()
		expect(story?.volumeTimes).toBeUndefined()
	})

	it('sees a price pushed back from the top', () => {
		expect(barStory(series({ high: 110, close: 100.5 }), 40 * 60)?.rejected).toBe('top')
	})

	it('says what the price did afterwards', () => {
		const bars = [...series({}), { ...quiet(41), close: 110 }]
		expect(barStory(bars, 40 * 60)?.since).toEqual({ bars: 1, percent: 10 })
	})

	it('knows nothing about a candle that is not there', () => {
		expect(barStory(series({}), 1)).toBeUndefined()
	})
})
