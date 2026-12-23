import type { Instrument } from '../api/chart-api'

export const MARKET_CATEGORIES = [
	'stocks',
	'funds',
	'futures',
	'forex',
	'crypto',
	'indices',
	'bonds',
	'commodities',
	'cfd',
] as const

export const INSTRUMENT_CATEGORIES = ['all', ...MARKET_CATEGORIES] as const

export type MarketCategory = (typeof MARKET_CATEGORIES)[number]
export type InstrumentCategory = (typeof INSTRUMENT_CATEGORIES)[number]

export const filterByCategory = (
	items: readonly Instrument[],
	category: InstrumentCategory,
): readonly Instrument[] =>
	category === 'all' ? items : items.filter((item) => item.category === category)
