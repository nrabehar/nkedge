import { ColorType, CrosshairMode, LineStyle } from 'lightweight-charts'
import type { DeepPartial, TimeChartOptions } from 'lightweight-charts'

import type { ChartColors } from './chart-colors'
import type { ChartPalette } from './chart-palette'

export const CHART_FONTS = {
	data: "'Martian Mono Variable', ui-monospace, monospace",
	sans: "'Mona Sans Variable', ui-sans-serif, system-ui, sans-serif",
	system: 'system-ui, sans-serif',
} as const

export type ChartFont = keyof typeof CHART_FONTS

export const CHART_FONT_IDS = ['data', 'sans', 'system'] as const satisfies readonly ChartFont[]

export const CHART_FONT = CHART_FONTS.data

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
