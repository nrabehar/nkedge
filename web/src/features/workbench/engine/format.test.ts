import { afterEach, describe, expect, it } from 'vitest'

import {
	formatChange,
	formatPrice,
	formatVolume,
	priceDigits,
	resolveLocale,
	setNumberLocale,
} from './format'

describe('format', () => {
	it('picks digits from the price magnitude', () => {
		expect(priceDigits(65_000)).toBe(2)
		expect(priceDigits(150)).toBe(3)
		expect(priceDigits(1.0845)).toBe(5)
		expect(priceDigits(undefined)).toBe(2)
	})

	it('formats missing values as a dash', () => {
		expect(formatPrice(undefined, 2)).toBe('—')
		expect(formatPrice(Number.NaN, 2)).toBe('—')
		expect(formatPrice(1.23456, 3)).toBe('1.235')
	})

	it('shortens volumes', () => {
		expect(formatVolume(950)).toBe('950')
		expect(formatVolume(12_345)).toBe('12.35K')
		expect(formatVolume(3_400_000)).toBe('3.40M')
	})

	it('computes the change against the previous close', () => {
		expect(formatChange(110, 100, 2)).toEqual({ text: '+10.00 (+10.00%)', direction: 'up' })
		expect(formatChange(90, 100, 1)?.direction).toBe('down')
		expect(formatChange(1, undefined, 2)).toBeUndefined()
	})
})

describe('grouped prices', () => {
	it('separates thousands like the TradingView axis', () => {
		expect(formatPrice(3648.5, 2)).toBe('3,648.50')
		expect(formatPrice(1234567.891, 2)).toBe('1,234,567.89')
		expect(formatPrice(1.08123, 5)).toBe('1.08123')
		expect(formatChange(3650, 3600, 2)?.text).toBe('+50.00 (+1.39%)')
	})
})

describe('number locale', () => {
	afterEach(() => setNumberLocale('en-US'))

	it('formats prices, changes and volumes with the chosen locale', () => {
		setNumberLocale('de-DE')
		expect(formatPrice(1234567.891, 2)).toBe('1.234.567,89')
		expect(formatChange(3650, 3600, 2)?.text).toBe('+50,00 (+1,39%)')
		expect(formatVolume(20_670)).toBe('20,67K')
	})

	it('resolves the browser language and falls back to a supported locale', () => {
		expect(resolveLocale('browser', ['fr-FR'])).toBe('fr-FR')
		expect(resolveLocale('browser', [])).toBe('en-US')
		expect(resolveLocale('de-DE', ['fr-FR'])).toBe('de-DE')
	})
})
