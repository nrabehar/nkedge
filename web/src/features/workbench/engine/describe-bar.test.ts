import { describe, expect, it } from 'vitest'

import { describeBar } from './describe-bar'

const bar = { time: 0, open: 10, high: 12, low: 9, close: 11, volume: 1500 }

describe('describeBar', () => {
	it('reads the bar in plain words for a screen reader', () => {
		expect(describeBar('Mon 14 Dec 09:00', bar, 10, 2, true)).toBe(
			'Mon 14 Dec 09:00, open 10.00, high 12.00, low 9.00, close 11.00, change +1.00 (+10.00%), volume 1.50K.',
		)
	})

	it('leaves out the change without a previous close and the volume when hidden', () => {
		expect(describeBar('09:00', bar, undefined, 1, false)).toBe(
			'09:00, open 10.0, high 12.0, low 9.0, close 11.0.',
		)
	})
})
