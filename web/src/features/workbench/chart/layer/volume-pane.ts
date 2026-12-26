import { HistogramSeries } from 'lightweight-charts'
import type { IChartApi, ISeriesApi } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../../engine/bar'
import { rgbaToHex } from '../../engine/colors'
import type { ChartSettings } from '../../state/chart-settings'
import { alphaHex } from '../main-series'
import { asTime } from '../time'

type ColorOf = (bar: Bar) => string

export const volumeColorOf = (
	bar: Bar,
	colors: ChartColors | undefined,
	settings: ChartSettings,
): string => {
	const up = colors?.bodyUp ?? rgbaToHex(settings.trading.winColor)
	const down = colors?.bodyDown ?? rgbaToHex(settings.trading.lossColor)
	return `${bar.close >= bar.open ? up : down}${alphaHex(settings.canvas.volumeOpacity)}`
}

export class VolumePane {
	private series: ISeriesApi<'Histogram'> | undefined
	private visible = true

	private readonly chart: IChartApi

	constructor(chart: IChartApi) {
		this.chart = chart
	}

	setVisible(visible: boolean): void {
		this.visible = visible
	}

	ensure(heightPercent: number): void {
		if (this.series) return
		this.series = this.chart.addSeries(HistogramSeries, {
			priceFormat: { type: 'volume' },
			priceScaleId: 'volume',
			lastValueVisible: false,
			priceLineVisible: false,
		})
		this.applyHeight(heightPercent)
	}

	applyHeight(heightPercent: number): void {
		if (!this.series) return
		const share = heightPercent / 100
		this.chart
			.priceScale('volume')
			.applyOptions({ scaleMargins: { top: 1 - share, bottom: 0 } })
	}

	show(bars: readonly Bar[], colorOf: ColorOf): void {
		const series = this.series
		if (!series) return
		series.applyOptions({ visible: this.visible })
		if (!this.visible) return
		series.setData(
			bars.map((bar) => ({ time: asTime(bar.time), value: bar.volume, color: colorOf(bar) })),
		)
	}

	updateLast(bar: Bar, colorOf: ColorOf): void {
		if (!this.series || !this.visible) return
		this.series.update({ time: asTime(bar.time), value: bar.volume, color: colorOf(bar) })
	}
}
