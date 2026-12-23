import { createChart } from 'lightweight-charts'
import type { IChartApi } from 'lightweight-charts'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

import { watchThemeChanges } from '@/shared/theme/watch-theme-changes'

import { chartAppearanceStore } from './chart-appearance-store'
import { resolveChartColors } from './chart-colors'
import type { ChartColors } from './chart-colors'
import { CHART_FONT, chartOptions } from './chart-options'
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

		const fit = () => {
			const width = element.clientWidth
			const height = element.clientHeight
			if (width <= 0 || height <= 0) return
			chart.applyOptions({ autoSize: false })
			chart.resize(width, height)
		}
		const applyColors = () => {
			const palette = readChartPalette(element)
			const colors = resolveChartColors(palette, chartAppearanceStore.get())
			chart.applyOptions(chartOptions(colors, palette))
			fit()
			created.applyColors(colors)
		}
		applyColors()
		let alive = true
		void document.fonts.load(`12px ${CHART_FONT}`).then(() => {
			if (alive) applyColors()
		})
		const resizing = new ResizeObserver(fit)
		resizing.observe(element)
		window.addEventListener('resize', fit)
		const stopWatchingTheme = watchThemeChanges(applyColors)
		const stopWatchingAppearance = chartAppearanceStore.subscribe(applyColors)

		return () => {
			alive = false
			resizing.disconnect()
			window.removeEventListener('resize', fit)
			stopWatchingTheme()
			stopWatchingAppearance()
			layer.current = null
			created.dispose?.()
			chart.remove()
		}
	}, [container, createLayer])

	return layer
}
