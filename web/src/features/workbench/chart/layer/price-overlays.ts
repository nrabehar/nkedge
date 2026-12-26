import { LineStyle } from 'lightweight-charts'
import type { IChartApi, IPriceLine } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../../engine/bar'
import { rgbaToCss } from '../../engine/colors'
import type { ChartSettings } from '../../state/chart-settings'
import type { PriceLevel, PriceMarker } from '../layer-types'
import type { MainSeries } from '../main-series'

import { ChartWatermark } from './chart-watermark'
import { FrameScheduler } from './frame-scheduler'
import { replacePriceLines, shownLevels } from './price-lines'
import { visibleExtremes } from './visible-bars'

type OverlayScene = {
	main: MainSeries | undefined
	bars: readonly Bar[]
	settings: ChartSettings
	colors: ChartColors | undefined
}

type HighLowTitles = { high: string; low: string }

export class PriceOverlays {
	private levels: PriceLevel[] = []
	private titles: HighLowTitles | undefined
	private levelLines: IPriceLine[] = []
	private markers: PriceMarker[] = []
	private markerLines: IPriceLine[] = []
	private readonly watermark: ChartWatermark
	private readonly extremes = new FrameScheduler(() => this.applyLevels())

	private readonly chart: IChartApi
	private readonly scene: () => OverlayScene

	constructor(chart: IChartApi, scene: () => OverlayScene) {
		this.chart = chart
		this.scene = scene
		this.watermark = new ChartWatermark(chart)
	}

	setLevels(levels: readonly PriceLevel[], titles: HighLowTitles | undefined): void {
		this.levels = [...levels]
		this.titles = titles
		this.applyLevels()
	}

	setMarkers(markers: readonly PriceMarker[]): void {
		this.markers = [...markers]
		this.applyMarkers()
	}

	setWatermark(text: string | undefined): void {
		this.watermark.setText(text)
		this.applyWatermark()
	}

	scheduleExtremes(): void {
		if (this.scene().settings.scales.highLow === 'line') this.extremes.request()
	}

	forgetLines(): void {
		this.markerLines = []
		this.levelLines = []
	}

	applyAll(): void {
		this.applyLevels()
		this.applyMarkers()
		this.applyWatermark()
	}

	dispose(): void {
		this.extremes.cancel()
	}

	private applyLevels(): void {
		const { main, bars, settings } = this.scene()
		if (!main) return
		const { scales, canvas } = settings
		const range = this.chart.timeScale().getVisibleLogicalRange()
		const extremes = scales.highLow === 'line' ? visibleExtremes(bars, range) : undefined
		const levels = shownLevels(this.levels, scales, this.titles, extremes)
		const color = rgbaToCss(canvas.levelColor)
		this.levelLines = replacePriceLines(main, this.levelLines, levels, color, LineStyle.Dotted)
	}

	private applyMarkers(): void {
		const { main, settings } = this.scene()
		if (!main) return
		const color = rgbaToCss(settings.canvas.markerColor)
		this.markerLines = replacePriceLines(
			main,
			this.markerLines,
			this.markers,
			color,
			LineStyle.Dashed,
		)
	}

	private applyWatermark(): void {
		const { main, settings, colors } = this.scene()
		this.watermark.apply(main !== undefined, settings, colors)
	}
}
