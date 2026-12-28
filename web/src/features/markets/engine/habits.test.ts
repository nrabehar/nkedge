import { describe, expect, it } from 'vitest'

import { hourText, liveliest, localHours } from './habits'
import { nearestIndex, pointsOf } from './chart-path'

const hours = Array.from({ length: 24 }, (_, hour) => ({
	hour,
	cases: 200,
	range: hour === 14 ? 3 : 1,
}))

describe('habits', () => {
	it('orders hours in local time and keeps every one', () => {
		const local = localHours(hours, Date.UTC(2026, 0, 5, 14, 30))
		expect(local.map(({ hour }) => hour)).toEqual(Array.from({ length: 24 }, (_, i) => i))
		expect(local.find(({ current }) => current)?.range).toBe(3)
	})

	it('finds the liveliest three hours', () => {
		const plain = hours.map((item) => ({ ...item, current: false }))
		expect(liveliest(plain)).toEqual({ from: 12, to: 15 })
		expect(liveliest(plain.map((item) => ({ ...item, range: null })))).toBeNull()
		expect(hourText(7)).toBe('07:00')
	})
})

describe('chart path', () => {
	it('keeps a flat series in the middle and stays inside the box', () => {
		expect(pointsOf([5, 5], 10, 20).map(({ y }) => y)).toEqual([10, 10])
		expect(pointsOf([1, 2], 10, 20).map(({ y }) => y)).toEqual([18, 2])
		expect(nearestIndex(1.4, 5)).toBe(4)
	})
})
