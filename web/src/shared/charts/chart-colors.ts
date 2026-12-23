import type { ChartAppearance, ChartColorKey } from './chart-appearance'
import type { ChartPalette } from './chart-palette'

export type ChartColors = Record<ChartColorKey, string>

export const themeChartColors = ({
	up,
	down,
	text,
	grid,
	background,
}: ChartPalette): ChartColors => ({
	bodyUp: up,
	bodyDown: down,
	borderUp: up,
	borderDown: down,
	wickUp: up,
	wickDown: down,
	background,
	grid,
	text,
})

export const resolveChartColors = (
	palette: ChartPalette,
	appearance: ChartAppearance,
): ChartColors => ({ ...themeChartColors(palette), ...appearance })
