import { CandlestickSeries } from 'lightweight-charts'
import type { CandlestickData, IChartApi, UTCTimestamp } from 'lightweight-charts'
import { useEffect, useRef } from 'react'

import { cn } from '$/cn'

import type { ChartColors } from './chart-colors'
import { useLightweightChart } from './use-lightweight-chart'

export type Candle = CandlestickData<UTCTimestamp>

type CandlestickChartProps = {
	candles: Candle[]
	className?: string
}

const candleColors = (colors: ChartColors) => ({
	upColor: colors.bodyUp,
	downColor: colors.bodyDown,
	borderUpColor: colors.borderUp,
	borderDownColor: colors.borderDown,
	wickUpColor: colors.wickUp,
	wickDownColor: colors.wickDown,
})

const createCandlestickLayer = (chart: IChartApi) => {
	const series = chart.addSeries(CandlestickSeries)
	return {
		applyColors: (colors: ChartColors) => series.applyOptions(candleColors(colors)),
		setCandles: (candles: Candle[]) => {
			series.setData(candles)
			chart.timeScale().fitContent()
		},
	}
}

export const CandlestickChart = ({ candles, className }: CandlestickChartProps) => {
	const container = useRef<HTMLDivElement>(null)
	const layer = useLightweightChart(container, createCandlestickLayer)

	useEffect(() => {
		layer.current?.setCandles(candles)
	}, [layer, candles])

	return <div ref={container} className={cn('h-80 w-full', className)} />
}
