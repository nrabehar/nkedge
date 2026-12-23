import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { compareLines } from '../engine/compare'
import type { CompareLine } from '../engine/compare'
import type { ResolutionCode } from '../engine/resolutions'
import { rgbaToCss } from '../engine/colors'
import { useChartSettings } from '../state/chart-settings-store'

import { useChartLimits, within } from './use-chart-limits'

type Item = { id: string; symbol: string }

const collect = (results: readonly { data: readonly Bar[] | undefined }[]) =>
	results.map((result) => result.data)

export const useCompare = (
	items: readonly Item[],
	main: readonly Bar[],
	resolution: ResolutionCode,
	price: PriceSide,
): CompareLine[] => {
	const settings = useChartSettings()
	const limits = useChartLimits()
	const limit = within(settings.data.extraBars, limits?.candles.max)
	const refresh = settings.data.refresh * 1000
	const palette = settings.canvas.compareColors
	const data = useQueries({
		queries: items.map((item) => ({
			queryKey: ['compare-bars', item.id, resolution, price, limit],
			queryFn: () => fetchBars({ instrument: item.id, resolution, price, limit }),
			refetchInterval: refresh,
			staleTime: refresh / 2,
		})),
		combine: collect,
	})

	return useMemo(() => {
		const loaded = new Map<string, readonly Bar[]>()
		for (const [index, item] of items.entries()) {
			const bars = data[index]
			if (bars) loaded.set(item.id, bars)
		}
		return compareLines(main, items, loaded, palette.map(rgbaToCss))
	}, [items, main, data, palette])
}
