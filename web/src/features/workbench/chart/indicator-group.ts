import {
	AreaSeries,
	BarSeries,
	CandlestickSeries,
	createSeriesMarkers,
	HistogramSeries,
	LineSeries,
	LineStyle,
	LineType,
} from 'lightweight-charts'
import type {
	IChartApi,
	IPriceLine,
	ISeriesApi,
	ISeriesMarkersPluginApi,
	SeriesType,
	Time,
} from 'lightweight-charts'

import type { TimeAxis } from '../drawings/time-axis'
import type { CandleModel, DrawModel, LineModel, RenderModel } from '../engine/render-model'

import { DrawingsPrimitive } from './drawing-primitive'
import type { DrawingStyle } from './drawing-primitive'
import { toSeriesMarkers } from './marker-map'
import { BandPrimitive, ShadePrimitive } from './primitives'
import { asTime } from './time'

export type IndicatorInput = {
	instanceId: string
	overlay: boolean
	precision: number | undefined
	models: RenderModel[]
}

export type LegendEntry = { id: number; title: string; color: string; value: number | undefined }

type LineHandle = { model: LineModel; series: ISeriesApi<SeriesType> }

type Visual =
	| { kind: 'line'; handle: LineHandle }
	| { kind: 'band'; primitive: BandPrimitive }
	| { kind: 'shade'; primitive: ShadePrimitive }
	| { kind: 'mark'; plugin: ISeriesMarkersPluginApi<Time> }
	| { kind: 'level' }
	| { kind: 'candle'; series: ISeriesApi<SeriesType> }
	| { kind: 'draw'; primitive: DrawingsPrimitive }

const LINE_STYLES = {
	solid: LineStyle.Solid,
	dashed: LineStyle.Dashed,
	dotted: LineStyle.Dotted,
} as const

export const signatureOf = ({ overlay, precision, models }: IndicatorInput): string =>
	JSON.stringify([
		overlay,
		precision,
		models.map((model) => {
			switch (model.kind) {
				case 'line':
					return [model.kind, model.id, model.style, model.width, model.color]
				case 'level':
					return [
						model.kind,
						model.id,
						model.price,
						model.color,
						model.style,
						model.width,
					]
				default:
					return [model.kind, model.id]
			}
		}),
	])

const priceFormat = (precision: number | undefined) =>
	precision === undefined
		? undefined
		: { type: 'price' as const, precision, minMove: 10 ** -precision }

export class IndicatorGroup {
	readonly instanceId: string
	readonly signature: string
	readonly overlay: boolean
	private readonly chart: IChartApi
	private readonly host: ISeriesApi<SeriesType>
	private readonly visuals = new Map<number, Visual>()
	private drawings: DrawingsPrimitive | undefined
	private readonly drawn = new Map<number, DrawModel>()
	private readonly priceLines: IPriceLine[] = []
	private readonly all: ISeriesApi<SeriesType>[] = []
	private axis: TimeAxis

	private readonly drawingStyle: () => DrawingStyle

	constructor(
		chart: IChartApi,
		main: ISeriesApi<SeriesType>,
		input: IndicatorInput,
		paneIndex: number,
		axis: TimeAxis,
		drawingStyle: () => DrawingStyle,
	) {
		this.drawingStyle = drawingStyle
		this.axis = axis
		this.chart = chart
		this.instanceId = input.instanceId
		this.signature = signatureOf(input)
		this.overlay = input.overlay
		const pane = input.overlay ? 0 : paneIndex
		this.host = input.overlay
			? main
			: this.track(
					chart.addSeries(
						LineSeries,
						{
							lineVisible: false,
							lastValueVisible: false,
							priceLineVisible: false,
							crosshairMarkerVisible: false,
							priceFormat: priceFormat(input.precision),
						},
						pane,
					),
				)
		for (const model of input.models) this.create(model, pane, input.precision)
		this.update(input.models)
	}

	private track<Series extends ISeriesApi<SeriesType>>(series: Series): Series {
		this.all.push(series)
		return series
	}

	private create(model: RenderModel, pane: number, precision: number | undefined): void {
		switch (model.kind) {
			case 'line':
				this.visuals.set(model.id, {
					kind: 'line',
					handle: { model, series: this.createLine(model, pane, precision) },
				})
				return
			case 'band': {
				const primitive = new BandPrimitive([])
				this.host.attachPrimitive(primitive)
				this.visuals.set(model.id, { kind: 'band', primitive })
				return
			}
			case 'shade': {
				const primitive = new ShadePrimitive([])
				this.host.attachPrimitive(primitive)
				this.visuals.set(model.id, { kind: 'shade', primitive })
				return
			}
			case 'mark':
				this.visuals.set(model.id, {
					kind: 'mark',
					plugin: createSeriesMarkers(this.host, []),
				})
				return
			case 'draw': {
				if (!this.drawings) {
					this.drawings = new DrawingsPrimitive(this.drawingStyle)
					this.drawings.setAxis(this.axis)
					this.host.attachPrimitive(this.drawings)
				}
				this.visuals.set(model.id, { kind: 'draw', primitive: this.drawings })
				return
			}
			case 'candle':
				this.visuals.set(model.id, {
					kind: 'candle',
					series: this.createCandles(model, pane, precision),
				})
				return
			case 'paintbar':
				return
			case 'level':
				this.priceLines.push(
					this.host.createPriceLine({
						price: model.price,
						color: model.color,
						lineWidth: Math.min(4, Math.max(1, model.width)) as 1 | 2 | 3 | 4,
						lineStyle: LINE_STYLES[model.style],
						title: model.title,
						axisLabelVisible: true,
					}),
				)
				this.visuals.set(model.id, { kind: 'level' })
		}
	}

	private createCandles(
		model: CandleModel,
		pane: number,
		precision: number | undefined,
	): ISeriesApi<SeriesType> {
		const common = {
			title: model.title,
			priceFormat: priceFormat(precision),
			lastValueVisible: false,
			priceLineVisible: false,
		}
		if (model.style === 'bars') {
			return this.track(
				this.chart.addSeries(BarSeries, { ...common, upColor: model.color }, pane),
			)
		}
		return this.track(
			this.chart.addSeries(
				CandlestickSeries,
				{ ...common, borderVisible: true, wickVisible: true },
				pane,
			),
		)
	}

	private createLine(
		model: LineModel,
		pane: number,
		precision: number | undefined,
	): ISeriesApi<SeriesType> {
		const common = {
			title: model.title,
			priceFormat: priceFormat(precision),
			lastValueVisible: false,
			priceLineVisible: false,
		}
		const width = Math.min(4, Math.max(1, model.width)) as 1 | 2 | 3 | 4
		switch (model.style) {
			case 'bars':
			case 'columns':
				return this.track(
					this.chart.addSeries(HistogramSeries, { ...common, color: model.color }, pane),
				)
			case 'area':
				return this.track(
					this.chart.addSeries(
						AreaSeries,
						{
							...common,
							lineColor: model.color,
							topColor: model.color,
							bottomColor: 'transparent',
							lineWidth: width,
						},
						pane,
					),
				)
			case 'dots':
			case 'cross':
				return this.track(
					this.chart.addSeries(
						LineSeries,
						{
							...common,
							color: model.color,
							lineVisible: false,
							pointMarkersVisible: true,
							pointMarkersRadius: model.style === 'cross' ? width + 2 : width + 1,
						},
						pane,
					),
				)
			default:
				return this.track(
					this.chart.addSeries(
						LineSeries,
						{
							...common,
							color: model.color,
							lineWidth: width,
							lineType: model.style === 'step' ? LineType.WithSteps : LineType.Simple,
						},
						pane,
					),
				)
		}
	}

	update(models: readonly RenderModel[]): void {
		for (const model of models) {
			const visual = this.visuals.get(model.id)
			if (!visual) continue
			if (visual.kind === 'line' && model.kind === 'line') {
				visual.handle.model = model
				visual.handle.series.setData(
					model.points.map((point) =>
						point.value === undefined
							? { time: asTime(point.time) }
							: {
									time: asTime(point.time),
									value: point.value,
									...(point.color ? { color: point.color } : {}),
								},
					),
				)
			} else if (visual.kind === 'candle' && model.kind === 'candle') {
				visual.series.setData(
					model.points.map((point) => ({
						time: asTime(point.time),
						open: point.open,
						high: point.high,
						low: point.low,
						close: point.close,
						color:
							model.style === 'hollow' && point.close >= point.open
								? 'transparent'
								: point.color,
						wickColor: point.wick,
						borderColor:
							point.border === 'rgba(0, 0, 0, 0)' ? point.color : point.border,
					})),
				)
			} else if (visual.kind === 'band' && model.kind === 'band') {
				visual.primitive.setData(model.segments)
			} else if (visual.kind === 'shade' && model.kind === 'shade') {
				visual.primitive.setData(model.ranges)
			} else if (visual.kind === 'mark' && model.kind === 'mark') {
				visual.plugin.setMarkers(toSeriesMarkers(model.markers))
			} else if (visual.kind === 'draw' && model.kind === 'draw') {
				this.drawn.set(model.id, model)
			}
		}
		this.drawings?.setObjects([
			{
				id: this.instanceId,
				models: [...this.drawn.values()],
				anchors: [],
				selected: false,
			},
		])
	}

	paneIndex(): number {
		return this.host.getPane().paneIndex()
	}

	setAxis(axis: TimeAxis): void {
		this.axis = axis
		for (const visual of this.visuals.values()) {
			if (visual.kind === 'draw') visual.primitive.setAxis(axis)
		}
	}

	moveToPane(index: number): void {
		if (this.overlay) return
		for (const series of this.all) {
			if (series.getPane().paneIndex() !== index) series.moveToPane(index)
		}
	}

	series(): ISeriesApi<SeriesType>[] {
		return this.all
	}

	legend(time: number | undefined): LegendEntry[] {
		const entries: LegendEntry[] = []
		for (const visual of this.visuals.values()) {
			if (visual.kind !== 'line') continue
			const { model } = visual.handle
			const point =
				time === undefined
					? model.points.findLast((item) => item.value !== undefined)
					: model.points.find((item) => item.time === time)
			entries.push({
				id: model.id,
				title: model.title,
				color: point?.color ?? model.color,
				value: point?.value,
			})
		}
		return entries
	}

	dispose(): void {
		if (this.drawings) this.host.detachPrimitive(this.drawings)
		this.drawings = undefined
		this.drawn.clear()
		for (const visual of this.visuals.values()) {
			if (visual.kind === 'band' || visual.kind === 'shade') {
				this.host.detachPrimitive(visual.primitive)
			} else if (visual.kind === 'mark') {
				visual.plugin.detach()
			}
		}
		for (const line of this.priceLines) this.host.removePriceLine(line)
		for (const series of this.all) this.chart.removeSeries(series)
		this.visuals.clear()
	}
}
