import { useQueries, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { dayQuote } from '../engine/day-quote'
import type { Quote } from '../engine/day-quote'
import { applyTick } from '../engine/live-tick'
import type { LiveTick } from '../engine/live-tick'
import { mergeBars } from '../engine/merge-bars'
import { chartSettingsStore, useChartSettings } from '../state/chart-settings-store'

import { useLiveQuotes } from './use-live-quotes'

const HOUR = 3600
const HOURS_LOADED = 48
const HOURS_SHOWN = 24
const REFRESH = 5 * 60_000

export type MarketQuote = { quote: Quote | undefined; curve: readonly number[] }

const barsKey = (id: string, price: PriceSide) => ['quote-bars', id, price] as const

export const knownQuotes = (
	client: QueryClient,
	ids: readonly string[],
	price: PriceSide,
): Map<string, Quote> => {
	const { timezone } = chartSettingsStore.get().symbol
	return new Map(
		ids.flatMap((id) => {
			const quote = dayQuote(client.getQueryData<Bar[]>(barsKey(id, price)) ?? [], timezone)
			return quote ? [[id, quote] as const] : []
		}),
	)
}

export const useQuotes = (ids: readonly string[], price: PriceSide): Map<string, MarketQuote> => {
	const client = useQueryClient()
	const { timezone } = useChartSettings().symbol
	const results = useQueries({
		queries: ids.map((id) => ({
			queryKey: barsKey(id, price),
			queryFn: async (): Promise<Bar[]> => {
				const bars = await fetchBars({
					instrument: id,
					resolution: 'H1',
					price,
					limit: HOURS_LOADED,
				})
				const live = client.getQueryData<Bar[]>(barsKey(id, price))?.at(-1)
				const saved = bars.at(-1)
				return live && saved && live.time >= saved.time ? mergeBars(bars, [live]) : bars
			},
			refetchInterval: REFRESH,
			staleTime: REFRESH,
		})),
	})
	const onTick = useCallback(
		(id: string, tick: LiveTick) =>
			client.setQueryData<Bar[]>(
				barsKey(id, price),
				(bars) => bars && [...applyTick(bars, tick, price, HOUR)],
			),
		[client, price],
	)
	useLiveQuotes(ids, onTick)
	return new Map(
		ids.map((id, index) => {
			const bars = results[index]?.data ?? []
			return [
				id,
				{
					quote: dayQuote(bars, timezone),
					curve: bars.slice(-HOURS_SHOWN).map((bar) => bar.close),
				},
			]
		}),
	)
}
