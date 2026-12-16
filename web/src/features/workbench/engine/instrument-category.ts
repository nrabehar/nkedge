import type { Instrument } from '../api/chart-api'

export const INSTRUMENT_CATEGORIES = [
	'all',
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

export type InstrumentCategory = (typeof INSTRUMENT_CATEGORIES)[number]

const KEYWORDS: Readonly<Record<Exclude<InstrumentCategory, 'all'>, readonly string[]>> = {
	stocks: ['stock', 'equity', 'share'],
	funds: ['fund', 'etf', 'etn'],
	futures: ['future'],
	forex: ['forex', 'currency', 'fx'],
	crypto: ['crypto', 'coin', 'token'],
	indices: ['index', 'indices'],
	bonds: ['bond'],
	commodities: ['commodity', 'metal', 'energy', 'agri'],
	cfd: ['cfd'],
}

const SPECIFIC = Object.keys(KEYWORDS).filter(
	(key): key is Exclude<InstrumentCategory, 'all'> => key !== 'cfd' && key in KEYWORDS,
)

export const categoryOf = (type: string): InstrumentCategory | undefined => {
	const normalized = type.toLowerCase()
	const match = SPECIFIC.find((category) =>
		KEYWORDS[category].some((word) => normalized.includes(word)),
	)
	if (match) return match
	return KEYWORDS.cfd.some((word) => normalized.includes(word)) ? 'cfd' : undefined
}

export const filterByCategory = (
	items: readonly Instrument[],
	category: InstrumentCategory,
): readonly Instrument[] =>
	category === 'all' ? items : items.filter((item) => categoryOf(item.type) === category)
