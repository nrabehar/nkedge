import { describe, expect, it } from 'vitest'

import type { Instrument } from '../api/chart-api'
import { INSTRUMENT_CATEGORIES, categoryOf, filterByCategory } from './instrument-category'

const make = (symbol: string, type: string): Instrument => ({
	id: symbol,
	symbol,
	name: symbol,
	type,
	source: 'test',
})

describe('categoryOf', () => {
	it('maps provider types onto categories', () => {
		expect(categoryOf('CURRENCY')).toBe('forex')
		expect(categoryOf('forex')).toBe('forex')
		expect(categoryOf('Crypto')).toBe('crypto')
		expect(categoryOf('METAL')).toBe('commodities')
		expect(categoryOf('equity')).toBe('stocks')
		expect(categoryOf('ETF')).toBe('funds')
		expect(categoryOf('CFD')).toBe('cfd')
		expect(categoryOf('mystery')).toBeUndefined()
	})

	it('only returns known categories', () => {
		for (const type of ['CURRENCY', 'cfd', 'index', 'bond', 'future']) {
			expect(INSTRUMENT_CATEGORIES).toContain(categoryOf(type))
		}
	})
})

describe('filterByCategory', () => {
	const items = [make('EURUSD', 'CURRENCY'), make('BTCUSD', 'crypto'), make('XAUUSD', 'METAL')]

	it('keeps everything for all', () => {
		expect(filterByCategory(items, 'all')).toHaveLength(3)
	})

	it('keeps only the matching category', () => {
		expect(filterByCategory(items, 'crypto').map((item) => item.symbol)).toEqual(['BTCUSD'])
		expect(filterByCategory(items, 'bonds')).toEqual([])
	})
})
