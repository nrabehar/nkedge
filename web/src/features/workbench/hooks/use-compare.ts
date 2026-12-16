import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import { fetchBars } from '../api/chart-api'
import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { compareLines } from '../engine/compare'
import type { CompareLine } from '../engine/compare'
import type { ResolutionCode } from '../engine/resolutions'

const LIMIT = 1500
const REFRESH_MS = 15_000

type Item = { id: string; symbol: string }

const collect = (results: readonly { data: readonly Bar[] | undefined }[]) =>
	results.map((result) => result.data)

export const useCompare = (
	items: readonly Item[],
	main: readonly Bar[],
	resolution: ResolutionCode,
	price: PriceSide,
): CompareLine[] => {
	const data = useQueries({
		queries: items.map((item) => ({
			queryKey: ['compare-bars', item.id, resolution, price],
			queryFn: () => fetchBars({ instrument: item.id, resolution, price, limit: LIMIT }),
			refetchInterval: REFRESH_MS,
			staleTime: REFRESH_MS / 2,
		})),
		combine: collect,
	})

	return useMemo(() => {
		const loaded = new Map<string, readonly Bar[]>()
		for (const [index, item] of items.entries()) {
			const bars = data[index]
			if (bars) loaded.set(item.id, bars)
		}
		return compareLines(main, items, loaded)
	}, [items, main, data])
}
