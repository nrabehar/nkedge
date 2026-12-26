import { LineSeries } from 'lightweight-charts'
import type { IChartApi, ISeriesApi } from 'lightweight-charts'

import type { CompareInput } from '../layer-types'
import { asTime } from '../time'

export class CompareOverlay {
	private inputs: CompareInput[] = []
	private readonly series = new Map<string, ISeriesApi<'Line'>>()

	private readonly chart: IChartApi

	constructor(chart: IChartApi) {
		this.chart = chart
	}

	set(lines: readonly CompareInput[]): void {
		this.inputs = [...lines]
	}

	sync(): void {
		this.removeUnwanted()
		for (const line of this.inputs) {
			const series = this.series.get(line.id) ?? this.createSeries()
			series.applyOptions({ color: line.color, title: line.symbol })
			series.setData(
				line.points.map((point) => ({ time: asTime(point.time), value: point.value })),
			)
			this.series.set(line.id, series)
		}
	}

	private removeUnwanted(): void {
		const wanted = new Set(this.inputs.map((line) => line.id))
		for (const [id, series] of this.series) {
			if (wanted.has(id)) continue
			this.chart.removeSeries(series)
			this.series.delete(id)
		}
	}

	private createSeries(): ISeriesApi<'Line'> {
		return this.chart.addSeries(LineSeries, {
			lineWidth: 2,
			priceLineVisible: false,
			crosshairMarkerVisible: false,
		})
	}
}
