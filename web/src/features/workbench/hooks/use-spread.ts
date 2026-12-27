import { useQueries } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { LiveTick } from '../engine/live-tick'
import type { ResolutionCode } from '../engine/resolutions'
import { useLiveQuotes } from './use-live-quotes'

export type Spread = { sell: number; buy: number }

const SIDES: readonly PriceSide[] = ['bid', 'ask']

export const useSpread = (
	instrument: string | undefined,
	resolution: ResolutionCode,
): Spread | undefined => {
	const [live, setLive] = useState<{ instrument: string; spread: Spread }>()
	const onTick = useCallback(
		(source: string, tick: LiveTick) =>
			setLive({ instrument: source, spread: { sell: tick.bid, buy: tick.ask } }),
		[],
	)
	useLiveQuotes(instrument ? [instrument] : [], onTick)
	const current = live && live.instrument === instrument ? live.spread : undefined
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
			enabled: instrument !== undefined && current === undefined,
			refetchInterval: 5_000,
			staleTime: 4_000,
		})),
	})
	const sell = results[0]?.data
	const buy = results[1]?.data
	if (current) return current
	return sell === undefined || buy === undefined ? undefined : { sell, buy }
}
