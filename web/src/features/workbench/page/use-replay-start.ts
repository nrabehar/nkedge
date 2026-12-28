import { useEffect, useRef, useState } from 'react'

import type { ChartData } from './use-chart-data'

const MOST_PAGES = 20
const EARLIEST = 0.3
const LATEST = 0.85

export const useReplayStart = ({ replay, bars, loadingOlder, exhausted, loadOlder }: ChartData) => {
	const [wanted, setWanted] = useState<number>()
	const pages = useRef(0)
	const first = bars[0]?.time
	const { select, selecting } = replay
	if (wanted !== undefined && !selecting) setWanted(undefined)

	useEffect(() => {
		if (wanted === undefined || first === undefined || loadingOlder || !selecting) return
		if (first <= wanted || exhausted || pages.current === 0) {
			select(Math.max(first, wanted))
			return
		}
		pages.current -= 1
		loadOlder()
	}, [wanted, first, loadingOlder, exhausted, loadOlder, select, selecting])

	return {
		waiting: wanted !== undefined,
		fromDate: (time: number) => {
			pages.current = MOST_PAGES
			setWanted(time)
		},
		anywhere: () => {
			const share = EARLIEST + Math.random() * (LATEST - EARLIEST)
			const bar = bars[Math.floor(bars.length * share)]
			if (bar) select(bar.time)
		},
	}
}
