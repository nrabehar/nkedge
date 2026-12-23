import { describe, expect, it } from 'vitest'

import type { Instrument } from '../api/chart-api'
import type { MarketCategory } from './instrument-category'
import { INSTRUMENT_CATEGORIES, MARKET_CATEGORIES, filterByCategory } from './instrument-category'

const make = (symbol: string, category?: MarketCategory): Instrument => ({
	id: symbol,
	symbol,
	name: symbol,
	type: 'PROVIDER_TYPE',
	source: 'test',
	...(category ? { category } : {}),
})

describe('categories', () => {
	it('offers every market category plus all', () => {
		expect(INSTRUMENT_CATEGORIES).toEqual(['all', ...MARKET_CATEGORIES])
	})
})

describe('filterByCategory', () => {
	const items = [make('EURUSD', 'forex'), make('BTCUSD', 'crypto'), make('XYZ')]

	it('keeps everything for all', () => {
		expect(filterByCategory(items, 'all')).toHaveLength(3)
	})

	it('keeps only the category the server gave', () => {
		expect(filterByCategory(items, 'crypto').map((item) => item.symbol)).toEqual(['BTCUSD'])
		expect(filterByCategory(items, 'bonds')).toEqual([])
	})
})
