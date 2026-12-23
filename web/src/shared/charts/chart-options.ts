import { ColorType, CrosshairMode, LineStyle } from 'lightweight-charts'
import type { DeepPartial, TimeChartOptions } from 'lightweight-charts'

import type { ChartColors } from './chart-colors'
import type { ChartPalette } from './chart-palette'

export const CHART_FONT = "'Martian Mono Variable', ui-monospace, monospace"

export const chartOptions = (
	{ background, grid, text }: ChartColors,
	{ crosshair, crosshairLabel }: ChartPalette,
): DeepPartial<TimeChartOptions> => ({
	autoSize: true,
	layout: {
		background: { type: ColorType.Solid, color: background },
		textColor: text,
		fontFamily: CHART_FONT,
		fontSize: 12,
		attributionLogo: false,
	},
	grid: {
		vertLines: { color: grid },
		horzLines: { color: grid },
	},
	crosshair: {
		mode: CrosshairMode.Normal,
		vertLine: {
			color: crosshair,
			width: 1,
			style: LineStyle.LargeDashed,
			labelBackgroundColor: crosshairLabel,
		},
		horzLine: {
			color: crosshair,
			width: 1,
			style: LineStyle.LargeDashed,
			labelBackgroundColor: crosshairLabel,
		},
	},
	rightPriceScale: { borderColor: grid },
	timeScale: {
		borderColor: grid,
		timeVisible: true,
		secondsVisible: false,
	},
})
