import { LineStyle } from 'lightweight-charts'
import type { IPriceLine } from 'lightweight-charts'

import type { ChartSettings } from '../../state/chart-settings'
import type { PriceLevel, PriceMarker } from '../layer-types'
import type { MainSeries } from '../main-series'

type Extremes = { high: number; low: number }
type HighLowTitles = { high: string; low: string }

export const replacePriceLines = (
	main: MainSeries,
	previous: readonly IPriceLine[],
	lines: readonly PriceMarker[],
	color: string,
	lineStyle: LineStyle,
): IPriceLine[] => {
	for (const line of previous) main.removePriceLine(line)
	return lines.map((line) =>
		main.createPriceLine({
			price: line.price,
			title: line.title,
			color,
			lineWidth: 1,
			lineStyle,
			axisLabelVisible: true,
		}),
	)
}

export const shownLevels = (
	levels: readonly PriceLevel[],
	scales: ChartSettings['scales'],
	titles: HighLowTitles | undefined,
	extremes: Extremes | undefined,
): PriceLevel[] => {
	const wanted = levels.filter((level) =>
		level.kind === 'prevClose' ? scales.prevDayClose === 'line' : scales.bidAsk === 'line',
	)
	if (titles && extremes) {
		wanted.push(
			{ kind: 'high', price: extremes.high, title: titles.high },
			{ kind: 'low', price: extremes.low, title: titles.low },
		)
	}
	return wanted
}
