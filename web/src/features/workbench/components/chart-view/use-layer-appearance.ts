import { useEffect } from 'react'
import type { RefObject } from 'react'

import type { ChartType } from '../../chart/layer-types'
import type { WorkbenchLayer } from '../../chart/workbench-layer'
import type { ChartSettings } from '../../state/chart-settings'

type Appearance = {
	chartType: ChartType
	digits: number
	settings: ChartSettings
	symbol: string | undefined
	timeframe: string
}

const watermarkOf = (
	symbol: string | undefined,
	timeframe: string,
	mode: ChartSettings['canvas']['watermark'],
): string | undefined => {
	if (symbol === undefined) return undefined
	return mode === 'symbolInterval' ? `${symbol}, ${timeframe}` : symbol
}

export const useLayerAppearance = (
	layer: RefObject<WorkbenchLayer | null>,
	{ chartType, digits, settings, symbol, timeframe }: Appearance,
) => {
	useEffect(() => {
		layer.current?.setChartType(chartType)
	}, [layer, chartType])

	useEffect(() => {
		layer.current?.setPrecision(digits)
	}, [layer, digits])

	useEffect(() => {
		layer.current?.setSettings(settings)
	}, [layer, settings])

	const watermark = watermarkOf(symbol, timeframe, settings.canvas.watermark)

	useEffect(() => {
		layer.current?.setWatermark(watermark)
	}, [layer, watermark])
}
