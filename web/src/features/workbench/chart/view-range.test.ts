import { describe, expect, it } from 'vitest'

import {
	latestInView,
	MIN_VISIBLE_BARS,
	toLogicalRange,
	toSavedView,
	ZOOM_STEP,
	zoomedRange,
} from './view-range'

const times = Array.from({ length: 100 }, (_, index) => 1000 + index * 60)

describe('saved view', () => {
	it('follows the latest bar when the right edge is at or past it', () => {
		expect(toSavedView({ from: 50, to: 109 }, times)).toEqual({
			span: 59,
			offset: 10,
			toTime: null,
		})
	})

	it('anchors on the right-edge time when scrolled into the past', () => {
		expect(toSavedView({ from: 10, to: 40 }, times)).toEqual({
			span: 30,
			offset: 40 - 99,
			toTime: times[40],
		})
	})

	it('ignores empty data and empty ranges', () => {
		expect(toSavedView({ from: 0, to: 10 }, [])).toBeUndefined()
		expect(toSavedView({ from: 5, to: 5 }, times)).toBeUndefined()
	})

	it('restores the same zoom at the new latest bar after more bars arrived', () => {
		const view = { span: 59, offset: 10, toTime: null }
		const more = [...times, 1000 + 100 * 60, 1000 + 101 * 60]
		expect(toLogicalRange(view, more)).toEqual({ from: 101 + 10 - 59, to: 111 })
	})

	it('restores a past window by time, wherever the bars now sit in the array', () => {
		const view = { span: 30, offset: -59, toTime: times[40] ?? 0 }
		const withOlder = [900, 960, ...times]
		expect(toLogicalRange(view, withOlder)).toEqual({ from: 12, to: 42 })
	})

	it('falls back to the latest bar when the saved time is newer than the data', () => {
		const view = { span: 30, offset: -5, toTime: 99_999 }
		expect(toLogicalRange(view, times)).toEqual({ from: 69, to: 99 })
	})
})

describe('zoomedRange', () => {
	it('keeps the right edge and narrows the span when zooming in', () => {
		expect(zoomedRange({ from: 0, to: 100 }, 1)).toEqual({
			from: 100 - 100 / ZOOM_STEP,
			to: 100,
		})
	})

	it('widens the span when zooming out', () => {
		expect(zoomedRange({ from: 50, to: 100 }, -1)).toEqual({
			from: 100 - 50 * ZOOM_STEP,
			to: 100,
		})
	})

	it('never shows fewer bars than the minimum', () => {
		expect(zoomedRange({ from: 95, to: 100 }, 1)).toEqual({
			from: 100 - MIN_VISIBLE_BARS,
			to: 100,
		})
	})
})

describe('latestInView', () => {
	it('tells whether the last bar is inside the visible range', () => {
		expect(latestInView({ from: 10, to: 110 }, 100)).toBe(true)
		expect(latestInView({ from: 10, to: 99 }, 100)).toBe(true)
		expect(latestInView({ from: 10, to: 98.5 }, 100)).toBe(false)
		expect(latestInView({ from: 0, to: 10 }, 0)).toBe(false)
	})
})
