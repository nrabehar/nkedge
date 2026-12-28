import {
	CandlestickSeries,
	createSeriesMarkers,
	LineStyle,
	type IChartApi,
	type SeriesMarker,
	type Time,
	type UTCTimestamp,
} from 'lightweight-charts'
import { useEffect, useRef } from 'react'

import { useLightweightChart, type ChartColors } from '@/shared/charts'

import type { JournalTrade, TradeCandle } from '../api/journal-api'
import { journalCopy } from '../copy'
import { useTradeCandles } from '../hooks/use-trade-candles'

const copy = journalCopy.drawer
const levels = journalCopy.positions

const secondsOf = (ms: number): UTCTimestamp => Math.floor(ms / 1000) as UTCTimestamp

const localSeconds = (ms: number): UTCTimestamp =>
	secondsOf(ms - new Date(ms).getTimezoneOffset() * 60_000)

const barAt = (candles: readonly TradeCandle[], iso: string): number => {
	const time = Date.parse(iso)
	return (candles.findLast((candle) => candle.time <= time) ?? candles[0])?.time ?? time
}

const createTradeLayer = (chart: IChartApi) => {
	const series = chart.addSeries(CandlestickSeries, {
		priceLineVisible: false,
		lastValueVisible: false,
	})
	const marks = createSeriesMarkers<Time>(series, [])
	let shown: { trade: JournalTrade; candles: readonly TradeCandle[] } | undefined
	let palette: ChartColors | undefined
	let lines: ReturnType<typeof series.createPriceLine>[] = []

	const draw = () => {
		if (!shown || !palette) return
		const { trade, candles } = shown
		const { text, bodyUp, bodyDown } = palette
		for (const line of lines) series.removePriceLine(line)
		lines = [
			{
				price: trade.entryPrice,
				title: levels.entry,
				color: text,
				lineStyle: LineStyle.Solid,
			},
			{ price: trade.stop, title: levels.stop, color: bodyDown, lineStyle: LineStyle.Dashed },
			{
				price: trade.target,
				title: levels.target,
				color: bodyUp,
				lineStyle: LineStyle.Dashed,
			},
		].flatMap(({ price, ...line }) =>
			price === null
				? []
				: [
						series.createPriceLine({
							...line,
							price,
							lineWidth: 1,
							axisLabelVisible: true,
						}),
					],
		)
		const buys = trade.side === 'long'
		const markers: SeriesMarker<Time>[] = [
			{
				time: localSeconds(barAt(candles, trade.entryAt)),
				position: buys ? 'belowBar' : 'aboveBar',
				shape: buys ? 'arrowUp' : 'arrowDown',
				color: text,
				text: levels.entry,
			},
			...trade.exits.map((exit): SeriesMarker<Time> => ({
				time: localSeconds(barAt(candles, exit.at)),
				position: buys ? 'aboveBar' : 'belowBar',
				shape: 'circle',
				color: text,
				text: copy.exit,
			})),
		]
		marks.setMarkers(markers.toSorted((a, b) => Number(a.time) - Number(b.time)))
	}

	return {
		applyColors: (colors: ChartColors) => {
			palette = colors
			series.applyOptions({
				upColor: colors.bodyUp,
				downColor: colors.bodyDown,
				borderUpColor: colors.borderUp,
				borderDownColor: colors.borderDown,
				wickUpColor: colors.wickUp,
				wickDownColor: colors.wickDown,
			})
			draw()
		},
		show: (trade: JournalTrade, candles: readonly TradeCandle[]) => {
			shown = { trade, candles }
			const kept = [trade.entryPrice, trade.exitPrice, trade.stop].filter(
				(price) => price !== null,
			)
			const size = Math.max(0, Math.ceil(-Math.log10(trade.entryPrice / 20_000)))
			series.applyOptions({
				priceFormat: { type: 'price', precision: size, minMove: 10 ** -size },
				autoscaleInfoProvider: (
					original: () => {
						priceRange: { minValue: number; maxValue: number } | null
					} | null,
				) => {
					const range = original()?.priceRange
					return range
						? {
								priceRange: {
									minValue: Math.min(range.minValue, ...kept),
									maxValue: Math.max(range.maxValue, ...kept),
								},
							}
						: null
				},
			})
			series.setData(
				candles.map(({ time, open, high, low, close }) => ({
					time: localSeconds(time),
					open,
					high,
					low,
					close,
				})),
			)
			chart.applyOptions({
				timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 3 },
			})
			chart.timeScale().fitContent()
			draw()
		},
	}
}

const Plot = ({ trade, candles }: { trade: JournalTrade; candles: readonly TradeCandle[] }) => {
	const container = useRef<HTMLDivElement>(null)
	const layer = useLightweightChart(container, createTradeLayer)
	useEffect(() => {
		layer.current?.show(trade, candles)
	}, [layer, trade, candles])
	return <div ref={container} className="h-64 w-full overflow-hidden rounded-lg border" />
}

export const TradeChart = ({ trade }: { trade: JournalTrade }) => {
	const candles = useTradeCandles(trade)
	if (
		trade.instrumentId === null ||
		(candles.data && candles.data.length === 0) ||
		candles.isError
	)
		return <p className="text-sm text-muted-foreground">{copy.chartEmpty}</p>
	if (!candles.data)
		return (
			<div
				aria-busy="true"
				className="h-64 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
			/>
		)
	return <Plot trade={trade} candles={candles.data} />
}
