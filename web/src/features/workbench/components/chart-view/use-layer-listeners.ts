import { useEffect, useMemo, useState } from 'react'
import type { RefObject } from 'react'

import type { CrosshairSnapshot, CursorPoint, Gutter } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import { crosshairStore } from '../../state/crosshair-store'
import { createPriceHoverStore } from '../../state/price-hover-store'

import { useLatest } from './use-latest'

type Callbacks = { onNeedOlder: () => void; onBarClick: (time: number) => void }

export const useLayerListeners = (
	layer: RefObject<WorkbenchLayer | null>,
	{ onNeedOlder, onBarClick }: Callbacks,
) => {
	const [snapshot, setSnapshot] = useState<CrosshairSnapshot>()
	const [tops, setTops] = useState<number[]>([])
	const [gutter, setGutter] = useState<Gutter>({ right: 0, bottom: 0 })
	const [latestVisible, setLatestVisible] = useState(true)
	const [point, setPoint] = useState<CursorPoint>()
	const priceHover = useMemo(() => createPriceHoverStore(), [])
	const needOlder = useLatest(onNeedOlder)
	const barClick = useLatest(onBarClick)

	useEffect(() => {
		layer.current?.onNeedOlder(() => needOlder.current())
		layer.current?.onCrosshair((next) => {
			setSnapshot(next)
			crosshairStore.set(next)
		})
		layer.current?.onLayout(setTops)
		layer.current?.onGutter(setGutter)
		layer.current?.onLatestVisible(setLatestVisible)
		layer.current?.onPointer(setPoint)
		layer.current?.onClick((time) => {
			if (time !== undefined) barClick.current(time)
		})
	}, [layer, needOlder, barClick])

	useEffect(() => {
		layer.current?.onPriceHover(priceHover.set)
	}, [layer, priceHover])

	return { snapshot, tops, gutter, latestVisible, point, priceHover }
}
