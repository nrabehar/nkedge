import { describe, expect, it } from 'vitest'

import {
	formatMoney,
	formatPercent,
	formatQuantity,
	formatRatio,
	formatScore,
	formatSigned,
	formatSignedPercent,
	formatStamp,
	trend,
} from './format-stats'

describe('format-stats', () => {
	it('groups digits and keeps a real minus sign', () => {
		expect(formatMoney(12345.678)).toBe('12,345.68')
		expect(formatMoney(-5)).toBe('−5.00')
		expect(formatMoney(undefined)).toBe('—')
		expect(formatMoney(Number.NaN)).toBe('—')
	})

	it('shows the sign of a result', () => {
		expect(formatSigned(10)).toBe('+10.00')
		expect(formatSigned(-10)).toBe('−10.00')
		expect(formatSigned(0)).toBe('0.00')
		expect(formatSignedPercent(0.1234)).toBe('+12.34%')
		expect(formatPercent(-0.5, 1)).toBe('−50.0%')
	})

	it('writes ratios and infinity', () => {
		expect(formatRatio(1.5)).toBe('1.50')
		expect(formatRatio(Number.POSITIVE_INFINITY)).toBe('∞')
		expect(formatRatio(undefined)).toBe('—')
	})

	it('scales quantity digits to the size', () => {
		expect(formatQuantity(1234.5)).toBe('1235')
		expect(formatQuantity(12.345)).toBe('12.35')
		expect(formatQuantity(0.12345)).toBe('0.1235')
	})

	it('formats a UTC stamp and a trend class', () => {
		expect(formatStamp(Date.UTC(2026, 0, 5, 13, 30))).toBe('2026-01-05 13:30')
		expect(trend(1)).toBe('text-up')
		expect(trend(-1)).toBe('text-down')
		expect(trend(0)).toBe('text-foreground')
	})

	it('formats an optimization score by its metric', () => {
		expect(formatScore('netProfit', 12.5)).toBe('+12.50')
		expect(formatScore('totalReturn', 0.1)).toBe('+10.00%')
		expect(formatScore('percentProfitable', 0.55)).toBe('55.0%')
		expect(formatScore('trades', 12.4)).toBe('12')
		expect(formatScore('sharpe', 1.234)).toBe('1.23')
		expect(formatScore('sharpe', null)).toBe('\u2014')
	})
})
