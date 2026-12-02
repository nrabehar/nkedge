import { z } from 'zod'

export const CANDLE_COLOR_KEYS = [
	'bodyUp',
	'bodyDown',
	'borderUp',
	'borderDown',
	'wickUp',
	'wickDown',
] as const

export const CANVAS_COLOR_KEYS = ['background', 'grid', 'text'] as const

export const CHART_COLOR_KEYS = [...CANDLE_COLOR_KEYS, ...CANVAS_COLOR_KEYS] as const

export type ChartColorKey = (typeof CHART_COLOR_KEYS)[number]

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i)

export const chartAppearanceSchema = z.partialRecord(z.enum(CHART_COLOR_KEYS), hexColor)

export type ChartAppearance = z.infer<typeof chartAppearanceSchema>
