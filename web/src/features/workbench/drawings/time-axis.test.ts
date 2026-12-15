import { describe, expect, it } from 'vitest'

import { logicalToTime, snapToBar, timeToLogical } from './time-axis'

const AXIS = { times: [100, 160, 220, 400], step: 60 }

describe('timeToLogical', () => {
	it('maps bar times to their index', () => {
		expect(timeToLogical(AXIS, 100)).toBe(0)
		expect(timeToLogical(AXIS, 220)).toBe(2)
		expect(timeToLogical(AXIS, 400)).toBe(3)
	})

	it('interpolates inside a gap between two bars', () => {
		expect(timeToLogical(AXIS, 190)).toBe(1.5)
		expect(timeToLogical(AXIS, 310)).toBe(2.5)
	})

	it('extrapolates before the first and after the last bar', () => {
		expect(timeToLogical(AXIS, 40)).toBe(-1)
		expect(timeToLogical(AXIS, 520)).toBe(5)
	})

	it('is undefined without bars', () => {
		expect(timeToLogical({ times: [], step: 60 }, 10)).toBeUndefined()
	})
})

describe('logicalToTime', () => {
	it('inverts timeToLogical', () => {
		for (const time of [40, 100, 130, 190, 220, 310, 400, 520]) {
			const logical = timeToLogical(AXIS, time) ?? Number.NaN
			expect(logicalToTime(AXIS, logical)).toBeCloseTo(time, 9)
		}
	})

	it('snaps a position to the nearest bar time', () => {
		expect(snapToBar(AXIS, 1.4)).toBe(160)
		expect(snapToBar(AXIS, 1.6)).toBe(220)
		expect(snapToBar(AXIS, 6.2)).toBe(580)
		expect(snapToBar(AXIS, -0.4)).toBe(100)
	})
})
