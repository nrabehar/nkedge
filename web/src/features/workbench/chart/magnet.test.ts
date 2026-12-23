import { describe, expect, it } from 'vitest'

import { nearestLevel } from './magnet'

const identity = (price: number): number => price
const partial = (price: number): number | null => (price === 120 ? null : price)

describe('nearestLevel', () => {
	const levels = [100, 120, 160]

	it('leaves the price alone when the magnet is off', () => {
		expect(nearestLevel(121, 121, levels, identity, 'off', 40)).toBe(121)
	})

	it('weak magnet snaps only within its range', () => {
		expect(nearestLevel(125, 125, levels, identity, 'weak', 40)).toBe(120)
		expect(nearestLevel(140, 140, [100, 200], identity, 'weak', 40)).toBe(140)
	})

	it('strong magnet always snaps to the closest level', () => {
		expect(nearestLevel(140, 140, [100, 200], identity, 'strong', 40)).toBe(100)
		expect(nearestLevel(1000, 1000, levels, identity, 'strong', 40)).toBe(160)
	})

	it('skips levels without a screen position', () => {
		expect(nearestLevel(121, 121, levels, partial, 'strong', 40)).toBe(100)
	})

	it('keeps the price when there is no candidate', () => {
		expect(nearestLevel(50, 50, [], identity, 'strong', 40)).toBe(50)
	})
})
