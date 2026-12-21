import { createChart } from 'lightweight-charts'
import type { IChartApi } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

import { watchThemeChanges } from '@/shared/theme/watch-theme-changes'

import { chartAppearanceStore } from './chart-appearance-store'
import { resolveChartColors } from './chart-colors'
import type { ChartColors } from './chart-colors'
import { chartOptions } from './chart-options'
import { readChartPalette } from './chart-palette'

export type ChartLayer = {
	applyColors: (colors: ChartColors) => void
	dispose?: () => void
}

export const useLightweightChart = <Layer extends ChartLayer>(
	container: RefObject<HTMLDivElement | null>,
	createLayer: (chart: IChartApi) => Layer,
): RefObject<Layer | null> => {
	const layer = useRef<Layer | null>(null)

	useEffect(() => {
		const element = container.current
		if (!element) return undefined

		const chart = createChart(element)
		const created = createLayer(chart)
		layer.current = created

		const applyColors = () => {
			const colors = resolveChartColors(readChartPalette(element), chartAppearanceStore.get())
			chart.applyOptions(chartOptions(colors))
			created.applyColors(colors)
		}
		applyColors()
		const stopWatchingTheme = watchThemeChanges(applyColors)
		const stopWatchingAppearance = chartAppearanceStore.subscribe(applyColors)

		return () => {
			stopWatchingTheme()
			stopWatchingAppearance()
			layer.current = null
			created.dispose?.()
			chart.remove()
		}
	}, [container, createLayer])

	return layer
}
