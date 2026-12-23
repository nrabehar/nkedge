import { describe, expect, it } from 'vitest'

import type { Bar } from './bar'
import { dayStats, marketStatus, sessionKindOf } from './symbol-info'

const bar = (time: number, open: number, high: number, low: number, close: number): Bar => ({
	time,
	open,
	high,
	low,
	close,
	volume: 10,
})

describe('dayStats', () => {
	it('summarises the last 24 hours of bars', () => {
		const hour = 3600
		const bars = [
			bar(0, 9, 9.5, 8.5, 9),
			bar(30 * hour, 10, 12, 9, 11),
			bar(40 * hour, 11, 15, 10, 12),
			bar(50 * hour, 12, 13, 8, 13),
		]
		expect(dayStats(bars)).toEqual({
			last: 13,
			change: 3,
			percent: 30,
			high: 15,
			low: 8,
			volume: 30,
		})
	})
	it('returns nothing without bars', () => {
		expect(dayStats([])).toBeUndefined()
	})
})

describe('marketStatus', () => {
	it('closes forex from Friday 22:00 to Sunday 22:00 UTC', () => {
		expect(marketStatus('forex', new Date('2026-12-16T12:00:00Z'))).toBe('open')
		expect(marketStatus('forex', new Date('2026-12-18T23:00:00Z'))).toBe('closed')
		expect(marketStatus('forex', new Date('2026-12-19T12:00:00Z'))).toBe('closed')
		expect(marketStatus('forex', new Date('2026-12-20T21:00:00Z'))).toBe('closed')
		expect(marketStatus('forex', new Date('2026-12-20T22:30:00Z'))).toBe('open')
	})
	it('keeps crypto open and other markets unknown', () => {
		expect(marketStatus('continuous', new Date('2026-12-19T12:00:00Z'))).toBe('open')
		expect(marketStatus('unknown', new Date())).toBe('unknown')
	})
	it('derives the session kind from the instrument category', () => {
		expect(sessionKindOf('forex')).toBe('forex')
		expect(sessionKindOf('crypto')).toBe('continuous')
		expect(sessionKindOf('stocks')).toBe('unknown')
		expect(sessionKindOf(undefined)).toBe('unknown')
	})
})
