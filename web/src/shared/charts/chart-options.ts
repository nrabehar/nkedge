import { ColorType, CrosshairMode } from 'lightweight-charts'
import type { DeepPartial, TimeChartOptions } from 'lightweight-charts'

import type { ChartColors } from './chart-colors'

export const chartOptions = ({
	background,
	grid,
	text,
}: ChartColors): DeepPartial<TimeChartOptions> => ({
	autoSize: true,
	layout: {
		background: { type: ColorType.Solid, color: background },
		textColor: text,
		fontFamily: 'Geist Variable, system-ui, sans-serif',
		fontSize: 12,
		attributionLogo: false,
	},
	grid: {
		vertLines: { color: grid },
		horzLines: { color: grid },
	},
	crosshair: { mode: CrosshairMode.Normal },
	rightPriceScale: { borderColor: grid },
	timeScale: {
		borderColor: grid,
		timeVisible: true,
		secondsVisible: false,
	},
})
