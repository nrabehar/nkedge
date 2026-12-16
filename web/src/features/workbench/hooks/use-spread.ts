import { useQueries } from '@tanstack/react-query'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { ResolutionCode } from '../engine/resolutions'

export type Spread = { sell: number; buy: number }

const SIDES: readonly PriceSide[] = ['bid', 'ask']

export const useSpread = (
	instrument: string | undefined,
	resolution: ResolutionCode,
): Spread | undefined => {
	const results = useQueries({
		queries: SIDES.map((price) => ({
			queryKey: ['spread', instrument, resolution, price],
			queryFn: async (): Promise<number | undefined> => {
				const bars = await fetchBars({
					instrument: instrument ?? '',
					resolution,
					price,
					limit: 1,
				})
				return bars.at(-1)?.close
			},
			enabled: instrument !== undefined,
			refetchInterval: 5_000,
			staleTime: 4_000,
		})),
	})
	const sell = results[0]?.data
	const buy = results[1]?.data
	return sell === undefined || buy === undefined ? undefined : { sell, buy }
}
