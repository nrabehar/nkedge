import { useQueries } from '@tanstack/react-query'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import { applyBars } from '../engine/paper'
import { workbenchStore } from '../state/workbench-store'
import type { PaperAccount } from '../state/paper-schema'

const FEED_BARS = 30

export const paperInstruments = (account: PaperAccount, current: string | undefined): string[] => {
	const ids = new Set<string>()
	for (const item of account.positions) ids.add(item.instrumentId)
	for (const item of account.orders) ids.add(item.instrumentId)
	if (current) ids.add(current)
	return [...ids]
}

const settle = (id: string, bars: Parameters<typeof applyBars>[2]): void => {
	const last = bars.at(-1)
	if (!last) return
	const prices = new Map([[id, last.close]])
	workbenchStore.update((state) => {
		const watched =
			state.paper.positions.some((item) => item.instrumentId === id) ||
			state.paper.orders.some((item) => item.instrumentId === id)
		if (!watched) return state
		const next = applyBars(state.paper, id, bars, prices)
		return next === state.paper ? state : { ...state, paper: next }
	})
}

export const usePaperFeed = (
	account: PaperAccount,
	current: string | undefined,
	price: PriceSide,
): ReadonlyMap<string, number> => {
	const ids = paperInstruments(account, current)
	const results = useQueries({
		queries: ids.map((id) => ({
			queryKey: ['paper-feed', id, price],
			queryFn: async () => {
				const bars = await fetchBars({
					instrument: id,
					resolution: 'M1',
					price,
					limit: FEED_BARS,
				})
				settle(id, bars)
				return bars
			},
			refetchInterval: 5000,
			staleTime: 4000,
		})),
	})
	const prices = new Map<string, number>()
	ids.forEach((id, index) => {
		const last = results[index]?.data?.at(-1)
		if (last) prices.set(id, last.close)
	})
	return prices
}
