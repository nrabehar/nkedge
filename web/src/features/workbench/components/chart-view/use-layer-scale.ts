import { useEffect } from 'react'
import type { RefObject } from 'react'

import type { ScaleMode } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import type { ScaleOptions } from '../../state/workbench-state'

import { useLatest } from './use-latest'

type Scale = {
	scale: ScaleMode
	scaleOptions: ScaleOptions
	onScaleOptions: (options: ScaleOptions) => void
	viewport: string | undefined
}

export const useLayerScale = (
	layer: RefObject<WorkbenchLayer | null>,
	{ scale, scaleOptions, onScaleOptions, viewport }: Scale,
) => {
	const latestOptions = useLatest(scaleOptions)

	useEffect(() => {
		layer.current?.setScaleMode(scale)
	}, [layer, scale])

	useEffect(() => {
		layer.current?.setScaleOptions(scaleOptions)
	}, [layer, scaleOptions])

	useEffect(() => {
		if (viewport && !latestOptions.current.auto)
			onScaleOptions({ ...latestOptions.current, auto: true })
	}, [viewport, onScaleOptions, latestOptions])

	useEffect(() => {
		layer.current?.onScaleLost(() => {
			if (!scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: true })
		})
	}, [layer, scaleOptions, onScaleOptions])

	useEffect(() => {
		layer.current?.onPricePan(() => {
			if (scaleOptions.auto) onScaleOptions({ ...scaleOptions, auto: false })
		})
	}, [layer, scaleOptions, onScaleOptions])
}
