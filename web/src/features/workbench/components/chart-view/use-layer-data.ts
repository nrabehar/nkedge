import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

import type { ChartType, PriceMarker } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import type { TimeAxis } from '../../drawings/time-axis'
import type { Bar } from '../../engine/bar'
import type { CompareLine } from '../../engine/compare'
import { viewportStore } from '../../state/viewport-store'

type Data = {
	bars: readonly Bar[]
	step: number
	chartType: ChartType
	compare: readonly CompareLine[]
	markers: readonly PriceMarker[]
	volume: boolean
	focus: { time: number; nonce: number } | undefined
	follow: boolean
	viewport: string | undefined
}

export const useLayerData = (
	layer: RefObject<WorkbenchLayer | null>,
	{ bars, step, chartType, compare, markers, volume, focus, follow, viewport }: Data,
) => {
	const shownType = useRef(chartType)

	useEffect(() => {
		if (focus) layer.current?.scrollToTime(focus.time)
	}, [layer, focus])

	const followedBar = follow ? bars.at(-1)?.time : undefined
	useEffect(() => {
		if (followedBar !== undefined) layer.current?.scrollToLatest()
	}, [layer, followedBar])

	useEffect(() => {
		layer.current?.setCompare(compare)
	}, [layer, compare])

	useEffect(() => {
		layer.current?.setPriceMarkers(markers)
	}, [layer, markers])

	useEffect(() => {
		layer.current?.setVolume(volume)
	}, [layer, volume])

	useEffect(() => {
		const axis: TimeAxis = { times: bars.map((bar) => bar.time), step }
		layer.current?.setAxis(axis)
	}, [layer, bars, step])

	useEffect(() => {
		layer.current?.setBars([...bars])
		if (shownType.current !== chartType) {
			shownType.current = chartType
			layer.current?.fitContent()
		}
	}, [layer, bars, chartType])

	useEffect(() => {
		layer.current?.onViewport((key, view) => viewportStore.save(key, view))
	}, [layer])

	useEffect(() => {
		layer.current?.setViewport(viewport, viewport ? viewportStore.get(viewport) : undefined)
	}, [layer, viewport])
}
