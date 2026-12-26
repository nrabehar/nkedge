import { useEffect, useMemo } from 'react'
import type { RefObject } from 'react'

import type { PriceLevel } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { workbenchCopy } from '../../copy'
import type { Bar } from '../../engine/bar'
import { previousDayClose } from '../../engine/day-change'
import type { Spread } from '../../hooks/use-spread'

type Levels = { bars: readonly Bar[]; timezone: string; spread: Spread | undefined }

export const useLayerLevels = (
	layer: RefObject<WorkbenchLayer | null>,
	{ bars, timezone, spread }: Levels,
) => {
	const titles = workbenchCopy.chartSettings.levels
	const dayClose = useMemo(() => previousDayClose(bars, undefined, timezone), [bars, timezone])
	const bid = spread?.sell
	const ask = spread?.buy

	useEffect(() => {
		const levels: PriceLevel[] = []
		if (dayClose !== undefined) {
			levels.push({ kind: 'prevClose', price: dayClose, title: titles.prevClose })
		}
		if (bid !== undefined) levels.push({ kind: 'bid', price: bid, title: titles.bid })
		if (ask !== undefined) levels.push({ kind: 'ask', price: ask, title: titles.ask })
		layer.current?.setLevels(levels, { high: titles.high, low: titles.low })
	}, [layer, dayClose, bid, ask, titles])
}
