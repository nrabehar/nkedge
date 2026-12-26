import { describe, expect, it } from 'vitest'

import { formatLevel, formatPercent, formatProfitFactor, toneOf } from './signal-format'

describe('signal formatting', () => {
	it('signs percentages', () => {
		expect(formatPercent(1.234)).toBe('+1.23%')
		expect(formatPercent(-0.5)).toBe('−0.5%')
		expect(formatPercent(null)).toBe('—')
	})

	it('shows a profit factor without losses as infinite', () => {
		expect(formatProfitFactor(null)).toBe('∞')
		expect(formatProfitFactor(1.456)).toBe('1.46')
	})

	it('keeps price precision', () => {
		expect(formatLevel(1.08321)).toBe('1.08321')
		expect(formatLevel(null)).toBe('—')
		expect(formatLevel(1.0935, 1.09132)).toBe('1.09350')
		expect(formatLevel(49321.6)).toBe('49,321.60')
	})

	it('colors results by direction', () => {
		expect(toneOf(2)).toBe('text-up')
		expect(toneOf(-2)).toBe('text-down')
		expect(toneOf(null)).toBe('text-muted-foreground')
	})
})
