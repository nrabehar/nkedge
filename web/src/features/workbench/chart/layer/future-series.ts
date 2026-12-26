import { LineSeries } from 'lightweight-charts'
import type { IChartApi, ISeriesApi } from 'lightweight-charts'

import type { Bar } from '../../engine/bar'
import { futureSlots } from '../main-series'

export class FutureSeries {
	private series: ISeriesApi<'Line'> | undefined

	private readonly chart: IChartApi

	constructor(chart: IChartApi) {
		this.chart = chart
	}

	push(bars: readonly Bar[], step: number): void {
		const series = this.series ?? this.create()
		series.setData(futureSlots(bars, step))
	}

	private create(): ISeriesApi<'Line'> {
		const series = this.chart.addSeries(LineSeries, {
			color: 'transparent',
			lastValueVisible: false,
			priceLineVisible: false,
			crosshairMarkerVisible: false,
			autoscaleInfoProvider: () => null,
		})
		this.series = series
		return series
	}
}
