import type { IChartApi } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../../engine/bar'
import type { ChartSettings } from '../../state/chart-settings'
import type { ChartType } from '../layer-types'
import { applyMainColors, createMainSeries, mainSeriesData } from '../main-series'
import type { MainSeries } from '../main-series'

import { FutureSeries } from './future-series'
import { candleStyleOf, mainLabelsOf, priceFormatOf } from './styles'
import { tailGrowth } from './tail-update'
import { VolumePane, volumeColorOf } from './volume-pane'

type PainterScene = {
	bars: readonly Bar[]
	step: number
	colors: ChartColors | undefined
	settings: ChartSettings
}

export class MainPainter {
	series: MainSeries | undefined
	type: ChartType = 'candles'
	digits: number | undefined
	paints: ReadonlyMap<number, string> = new Map()
	private readonly volume: VolumePane
	private readonly future: FutureSeries

	private readonly chart: IChartApi
	private readonly scene: () => PainterScene

	constructor(chart: IChartApi, scene: () => PainterScene) {
		this.chart = chart
		this.scene = scene
		this.volume = new VolumePane(chart)
		this.future = new FutureSeries(chart)
	}

	rebuild(): MainSeries {
		if (this.series) this.chart.removeSeries(this.series)
		this.series = createMainSeries(this.chart, this.type)
		return this.series
	}

	restyle(): void {
		const { colors, bars, step, settings } = this.scene()
		if (colors && this.series)
			applyMainColors(this.series, this.type, colors, bars, step, candleStyleOf(settings))
	}

	setData(): void {
		this.series?.setData(this.dataFor(this.scene().bars))
	}

	pushAll(): void {
		this.setData()
		this.future.push(this.scene().bars, this.scene().step)
		this.showVolume()
	}

	appendTail(previous: readonly Bar[]): boolean {
		const main = this.series
		const { bars, step } = this.scene()
		const last = bars.at(-1)
		const growth = main ? tailGrowth(previous, bars, this.type) : undefined
		if (!main || !last || growth === undefined) return false
		const point = this.dataFor(bars.slice(-2)).at(-1)
		if (!point) return false
		main.update(point)
		this.volume.updateLast(last, this.volumeColor)
		if (growth === 1) this.future.push(bars, step)
		return true
	}

	applyPrecision(): void {
		if (this.digits === undefined) return
		this.series?.applyOptions({ priceFormat: priceFormatOf(this.digits) })
	}

	applyLabels(): void {
		this.series?.applyOptions(mainLabelsOf(this.scene().settings.scales.symbolLabel))
	}

	setDigits(digits: number): void {
		if (digits === this.digits) return
		this.digits = digits
		this.applyPrecision()
	}

	setVolume(visible: boolean): void {
		this.volume.setVisible(visible)
		this.showVolume()
	}

	ensureVolume(): void {
		this.volume.ensure(this.scene().settings.canvas.volumeHeight)
	}

	applyVolumeHeight(): void {
		this.volume.applyHeight(this.scene().settings.canvas.volumeHeight)
	}

	showVolume(): void {
		this.volume.show(this.scene().bars, this.volumeColor)
	}

	private readonly volumeColor = (bar: Bar): string => {
		const { colors, settings } = this.scene()
		return volumeColorOf(bar, colors, settings)
	}

	private dataFor(bars: readonly Bar[]) {
		const { colors, settings } = this.scene()
		return mainSeriesData(this.type, bars, colors, candleStyleOf(settings), this.paints)
	}
}
