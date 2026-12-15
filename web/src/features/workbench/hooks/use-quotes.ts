import { useQueries } from '@tanstack/react-query'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'

export type Quote = { last: number; change: number; percent: number }

export const useQuotes = (ids: readonly string[], price: PriceSide): Map<string, Quote> => {
	const results = useQueries({
		queries: ids.map((id) => ({
			queryKey: ['quote', id, price],
			queryFn: async (): Promise<Quote | undefined> => {
				const bars = await fetchBars({ instrument: id, resolution: 'D1', price, limit: 2 })
				const latest = bars.at(-1)
				if (!latest) return undefined
				const previous = bars.length > 1 ? bars[0]?.close : latest.open
				const base = previous ?? latest.open
				const change = latest.close - base
				return {
					last: latest.close,
					change,
					percent: base === 0 ? 0 : (change / base) * 100,
				}
			},
			refetchInterval: 15_000,
			staleTime: 10_000,
		})),
	})
	const quotes = new Map<string, Quote>()
	ids.forEach((id, index) => {
		const quote = results[index]?.data
		if (quote) quotes.set(id, quote)
	})
	return quotes
}
