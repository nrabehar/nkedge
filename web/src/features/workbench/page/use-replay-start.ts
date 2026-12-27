import { useEffect, useState } from 'react'

import type { ChartData } from './use-chart-data'

const MOST_PAGES = 20
const EARLIEST = 0.3
const LATEST = 0.85

export const useReplayStart = ({ replay, bars, loadingOlder, loadOlder }: ChartData) => {
	const [wanted, setWanted] = useState<{ time: number; pages: number }>()
	const first = bars[0]?.time
	const { select, selecting } = replay

	useEffect(() => {
		if (!wanted || first === undefined || loadingOlder) return
		if (!selecting) {
			setWanted(undefined)
		} else if (first <= wanted.time || wanted.pages === 0) {
			select(Math.max(first, wanted.time))
			setWanted(undefined)
		} else {
			loadOlder()
			setWanted({ ...wanted, pages: wanted.pages - 1 })
		}
	}, [wanted, first, loadingOlder, loadOlder, select, selecting])

	return {
		waiting: wanted !== undefined,
		fromDate: (time: number) => setWanted({ time, pages: MOST_PAGES }),
		anywhere: () => {
			const share = EARLIEST + Math.random() * (LATEST - EARLIEST)
			const bar = bars[Math.floor(bars.length * share)]
			if (bar) select(bar.time)
		},
	}
}
