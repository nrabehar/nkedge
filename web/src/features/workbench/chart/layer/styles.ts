import { CHART_FONTS } from '@/shared/charts'
import type { ChartColors } from '@/shared/charts'

import { rgbaToCss } from '../../engine/colors'
import { groupedNumber } from '../../engine/format'
import type { ChartSettings } from '../../state/chart-settings'
import type { EffectStyle } from '../cursor-effects'
import type { DrawingStyle } from '../drawing-primitive'
import type { CandleStyle } from '../main-series'

export const fontFamilyOf = (settings: ChartSettings): string => CHART_FONTS[settings.canvas.font]

export const effectStyleOf = (settings: ChartSettings): EffectStyle => ({
	pen: settings.canvas.penColor,
	font: fontFamilyOf(settings),
})

export const drawingStyleOf = (
	settings: ChartSettings,
	colors: ChartColors | undefined,
): DrawingStyle => {
	const { handleSize, handleReach, lineReach, drawingAccent, levelColor } = settings.canvas
	return {
		handleSize,
		handleReach,
		lineReach,
		accent: rgbaToCss(drawingAccent),
		surface: colors?.background ?? rgbaToCss(levelColor),
		ink: colors?.text ?? rgbaToCss(levelColor),
		font: fontFamilyOf(settings),
	}
}

export const candleStyleOf = (settings: ChartSettings): CandleStyle => {
	const { colorByPrevClose, body, borders, wick } = settings.symbol
	return {
		byPrevClose: colorByPrevClose,
		body,
		borders,
		wick,
		fill: settings.canvas.areaOpacity,
	}
}

export const styleChanged = (previous: ChartSettings, next: ChartSettings): boolean => {
	const before = previous.symbol
	const after = next.symbol
	return (
		before.colorByPrevClose !== after.colorByPrevClose ||
		before.body !== after.body ||
		before.borders !== after.borders ||
		before.wick !== after.wick ||
		previous.canvas.areaOpacity !== next.canvas.areaOpacity ||
		previous.canvas.volumeOpacity !== next.canvas.volumeOpacity
	)
}

export const mainLabelsOf = (mode: ChartSettings['scales']['symbolLabel']) => ({
	lastValueVisible: mode === 'value' || mode === 'valueLine',
	priceLineVisible: mode === 'line' || mode === 'valueLine',
})

export const priceFormatOf = (digits: number) => ({
	type: 'custom' as const,
	formatter: (price: number) => groupedNumber(price, digits),
	minMove: 10 ** -digits,
})
