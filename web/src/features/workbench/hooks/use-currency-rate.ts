import { useQuery } from '@tanstack/react-query'

import { fetchBars, fetchInstruments } from '../api/chart-api'
import { pairSymbols } from '../engine/currencies'

const findPair = async (from: string, to: string) => {
	for (const [index, symbol] of pairSymbols(from, to).entries()) {
		const found = await fetchInstruments(symbol)
		const match = found.find(
			(item) => item.symbol.toUpperCase().replaceAll(/[^A-Z]/g, '') === symbol,
		)
		if (match) return { id: match.id, inverse: index === 1 }
	}
	return undefined
}

export const useCurrencyRate = (from: string, to: string | undefined): number | undefined => {
	const target = to !== undefined && to !== from ? to : undefined
	const query = useQuery({
		queryKey: ['currency-rate', from, target],
		enabled: target !== undefined,
		staleTime: 60_000,
		queryFn: async () => {
			if (!target) return 1
			const pair = await findPair(from, target)
			if (!pair) return undefined
			const bars = await fetchBars({
				instrument: pair.id,
				resolution: 'D1',
				price: 'mid',
				limit: 1,
			})
			const close = bars.at(-1)?.close
			if (!close) return undefined
			return pair.inverse ? 1 / close : close
		},
	})
	return target === undefined ? 1 : query.data
}
