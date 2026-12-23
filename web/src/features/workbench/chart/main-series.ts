import {
	AreaSeries,
	BarSeries,
	BaselineSeries,
	CandlestickSeries,
	HistogramSeries,
	LineSeries,
	LineType,
} from 'lightweight-charts'
import type { IChartApi, ISeriesApi, SeriesType } from 'lightweight-charts'

import type { ChartColors } from '@/shared/charts'

import type { Bar } from '../engine/bar'
import { heikinAshi } from '../engine/heikin-ashi'

import type { ChartType } from './layer-types'
import { asTime } from './time'

export type MainSeries = ISeriesApi<SeriesType>

export const alphaHex = (percent: number): string =>
	Math.round((Math.min(Math.max(percent, 0), 100) / 100) * 255)
		.toString(16)
		.padStart(2, '0')

export type CandleStyle = {
	byPrevClose: boolean
	body: boolean
	borders: boolean
	wick: boolean
	fill: number
}

export const DEFAULT_CANDLE_STYLE: CandleStyle = {
	byPrevClose: false,
	body: true,
	borders: true,
	wick: true,
	fill: 40,
}

const PREV_CLOSE_TYPES: ReadonlySet<ChartType> = new Set(['candles', 'heikin', 'bars'])

const LINE_TYPES: ReadonlySet<ChartType> = new Set([
	'line',
	'markers',
	'stepline',
	'area',
	'baseline',
])

export const plotsAtClose = (type: ChartType): boolean => LINE_TYPES.has(type)

const NO_PAINTS: ReadonlyMap<number, string> = new Map()

export const samePaints = (
	a: ReadonlyMap<number, string>,
	b: ReadonlyMap<number, string>,
): boolean => a.size === b.size && [...a].every(([time, color]) => b.get(time) === color)

export const mainSeriesData = (
	type: ChartType,
	bars: readonly Bar[],
	colors: ChartColors | undefined,
	style: CandleStyle = DEFAULT_CANDLE_STYLE,
	paints: ReadonlyMap<number, string> = NO_PAINTS,
) => {
	const source = type === 'heikin' ? heikinAshi(bars) : bars
	const tint = (bar: Bar) =>
		paints.get(bar.time) ?? (bar.close >= bar.open ? colors?.bodyUp : colors?.bodyDown)
	if (type === 'columns') {
		return source.map((bar) => ({ time: asTime(bar.time), value: bar.close, color: tint(bar) }))
	}
	if (type === 'highlow') {
		return source.map((bar) => ({
			time: asTime(bar.time),
			open: bar.low,
			high: bar.high,
			low: bar.low,
			close: bar.high,
			color: tint(bar),
		}))
	}
	if (LINE_TYPES.has(type)) {
		return source.map((bar) => {
			const color = paints.get(bar.time)
			const point = { time: asTime(bar.time), value: bar.close }
			return color === undefined ? point : { ...point, color }
		})
	}
	const tinted = style.byPrevClose && colors !== undefined && PREV_CLOSE_TYPES.has(type)
	return source.map((bar, index) => {
		const point = {
			time: asTime(bar.time),
			open: bar.open,
			high: bar.high,
			low: bar.low,
			close: bar.close,
		}
		const painted = paints.get(bar.time)
		if (painted !== undefined) {
			return { ...point, color: painted, borderColor: painted, wickColor: painted }
		}
		if (!tinted) return point
		const up = bar.close >= (source[index - 1]?.close ?? bar.open)
		return {
			...point,
			color:
				style.body || type === 'bars'
					? up
						? colors.bodyUp
						: colors.bodyDown
					: 'transparent',
			borderColor: up ? colors.borderUp : colors.borderDown,
			wickColor: up ? colors.wickUp : colors.wickDown,
		}
	})
}

const FUTURE_BARS = 500
const MAX_FUTURE_STEP = 86_400

export const futureSlots = (bars: readonly Bar[], step: number) => {
	const last = bars.at(-1)
	if (!last || !(step > 0) || step >= MAX_FUTURE_STEP) return []
	return Array.from({ length: FUTURE_BARS }, (_, index) => ({
		time: asTime((last.end ?? last.time + step) + step * index),
	}))
}

export const createMainSeries = (chart: IChartApi, type: ChartType): MainSeries => {
	switch (type) {
		case 'bars':
			return chart.addSeries(BarSeries)
		case 'line':
			return chart.addSeries(LineSeries, { lineWidth: 2 })
		case 'markers':
			return chart.addSeries(LineSeries, { lineWidth: 2, pointMarkersVisible: true })
		case 'columns':
			return chart.addSeries(HistogramSeries)
		case 'highlow':
			return chart.addSeries(CandlestickSeries, { wickVisible: false, borderVisible: false })
		case 'stepline':
			return chart.addSeries(LineSeries, { lineWidth: 2, lineType: LineType.WithSteps })
		case 'area':
			return chart.addSeries(AreaSeries, { lineWidth: 2 })
		case 'baseline':
			return chart.addSeries(BaselineSeries)
		default:
			return chart.addSeries(CandlestickSeries)
	}
}

export const applyMainColors = (
	main: MainSeries,
	type: ChartType,
	colors: ChartColors,
	bars: readonly Bar[],
	step: number,
	style: CandleStyle = DEFAULT_CANDLE_STYLE,
): void => {
	switch (type) {
		case 'bars':
			main.applyOptions({ upColor: colors.bodyUp, downColor: colors.bodyDown })
			return
		case 'line':
		case 'markers':
		case 'stepline':
			main.applyOptions({ color: colors.bodyUp })
			return
		case 'columns':
		case 'highlow':
			main.setData([...mainSeriesData(type, bars, colors, style), ...futureSlots(bars, step)])
			return
		case 'area':
			main.applyOptions({
				lineColor: colors.bodyUp,
				topColor: `${colors.bodyUp}${alphaHex(style.fill)}`,
				bottomColor: 'transparent',
			})
			return
		case 'baseline':
			main.applyOptions({
				baseValue: { type: 'price', price: bars[0]?.close ?? 0 },
				topLineColor: colors.bodyUp,
				bottomLineColor: colors.bodyDown,
				topFillColor1: `${colors.bodyUp}${alphaHex(style.fill)}`,
				topFillColor2: 'transparent',
				bottomFillColor1: 'transparent',
				bottomFillColor2: `${colors.bodyDown}${alphaHex(style.fill)}`,
			})
			return
		default:
			main.applyOptions({
				upColor: type === 'hollow' || !style.body ? 'transparent' : colors.bodyUp,
				downColor: style.body ? colors.bodyDown : 'transparent',
				borderVisible: style.borders,
				wickVisible: style.wick,
				borderUpColor: colors.borderUp,
				borderDownColor: colors.borderDown,
				wickUpColor: colors.wickUp,
				wickDownColor: colors.wickDown,
			})
	}
}
