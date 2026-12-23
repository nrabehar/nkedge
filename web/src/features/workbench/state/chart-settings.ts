import { z } from 'zod'

import { RANGE_IDS } from '../engine/ranges'

export const VISIBILITIES = ['always', 'hover', 'never'] as const
export const TITLE_MODES = ['description', 'ticker', 'both'] as const
export const LABEL_MODES = ['hidden', 'value', 'line', 'valueLine'] as const
export const LINE_MODES = ['hidden', 'line'] as const
export const WATERMARKS = ['hidden', 'symbol', 'symbolInterval'] as const
export const DATE_FORMATS = ['dMonYy', 'isoDate', 'dmy', 'mdy'] as const
export const COLOR_VISIONS = ['standard', 'contrast'] as const
export const BROWSER_ZONE = 'browser'
export const BROWSER_LOCALE = 'browser'
export const UI_SCALES = ['87.5', '100', '112.5', '125', '150'] as const
export const MOTIONS = ['system', 'reduce'] as const
export const TOOL_DOCKS = ['dock', 'rail'] as const

export const MIN_TEXT_SIZE = 9
export const MAX_TEXT_SIZE = 20
export const MAX_PRECISION = 10
export const MAX_MARGIN = 45
export const MAX_LENS_REACH = 200
export const MAX_RIGHT_BARS = 200
export const MAX_KEYBOARD_JUMP = 500
export const MAX_ATR_LENGTH = 200
export const MAX_REVERSAL = 20
export const MIN_ZOOM_STEP = 1.05
export const MAX_ZOOM_STEP = 3
export const MIN_WATERMARK_SIZE = 12
export const MAX_WATERMARK_SIZE = 200
export const MIN_VOLUME_HEIGHT = 5
export const MAX_VOLUME_HEIGHT = 60

const percent = (value: number) => z.number().min(0).max(100).default(value)

const symbolSchema = z.object({
	colorByPrevClose: z.boolean().default(false),
	body: z.boolean().default(true),
	borders: z.boolean().default(true),
	wick: z.boolean().default(true),
	precision: z.number().int().min(0).max(MAX_PRECISION).nullable().default(null),
	timezone: z.string().default(BROWSER_ZONE),
	atrLength: z.number().int().min(1).max(MAX_ATR_LENGTH).default(14),
	lineBreakDepth: z.number().int().min(1).max(MAX_REVERSAL).default(3),
	reversalBoxes: z.number().int().min(1).max(MAX_REVERSAL).default(3),
	kagiMultiple: z.number().min(0.5).max(MAX_REVERSAL).default(2),
})

const statusLineSchema = z.object({
	logo: z.boolean().default(true),
	title: z.enum(TITLE_MODES).default('description'),
	marketStatus: z.boolean().default(true),
	chartValues: z.boolean().default(true),
	barChange: z.boolean().default(true),
	volume: z.boolean().default(true),
	lastDayChange: z.boolean().default(false),
	buySell: z.boolean().default(true),
	indicatorTitles: z.boolean().default(true),
	indicatorInputs: z.boolean().default(true),
	indicatorValues: z.boolean().default(true),
	background: z.boolean().default(false),
	backgroundOpacity: percent(50),
})

const scalesSchema = z.object({
	currencyUnit: z.enum(VISIBILITIES).default('always'),
	scaleButtons: z.enum(VISIBILITIES).default('always'),
	countdown: z.boolean().default(true),
	symbolLabel: z.enum(LABEL_MODES).default('valueLine'),
	prevDayClose: z.enum(LINE_MODES).default('hidden'),
	highLow: z.enum(LINE_MODES).default('hidden'),
	bidAsk: z.enum(LINE_MODES).default('hidden'),
	dayOfWeek: z.boolean().default(true),
	dateFormat: z.enum(DATE_FORMATS).default('dMonYy'),
	hours12: z.boolean().default(false),
})

const canvasSchema = z.object({
	vertGrid: z.boolean().default(true),
	horzGrid: z.boolean().default(true),
	cursorLines: z.boolean().default(true),
	cursorReadout: z.boolean().default(true),
	lensReach: z.number().int().min(0).max(MAX_LENS_REACH).default(12),
	navigator: z.boolean().default(true),
	colorVision: z.enum(COLOR_VISIONS).default('standard'),
	watermark: z.enum(WATERMARKS).default('hidden'),
	textSize: z.number().min(MIN_TEXT_SIZE).max(MAX_TEXT_SIZE).default(11),
	navigation: z.enum(VISIBILITIES).default('hover'),
	marginTop: z.number().min(0).max(MAX_MARGIN).default(20),
	marginBottom: z.number().min(0).max(MAX_MARGIN).default(10),
	marginRight: z.number().min(0).max(MAX_RIGHT_BARS).default(10),
	volumeOpacity: percent(18),
	volumeHeight: z.number().min(MIN_VOLUME_HEIGHT).max(MAX_VOLUME_HEIGHT).default(14),
	areaOpacity: percent(40),
	watermarkOpacity: percent(18),
	watermarkSize: z.number().min(MIN_WATERMARK_SIZE).max(MAX_WATERMARK_SIZE).default(48),
	keyboardJump: z.number().int().min(2).max(MAX_KEYBOARD_JUMP).default(10),
	zoomStep: z.number().min(MIN_ZOOM_STEP).max(MAX_ZOOM_STEP).default(1.25),
	scrollShare: z.number().min(5).max(100).default(25),
	magnetRange: z.number().int().min(4).max(MAX_LENS_REACH).default(40),
})

const alertsSchema = z.object({
	lines: z.boolean().default(true),
	onlyActive: z.boolean().default(true),
})

const interfaceSchema = z.object({
	scale: z.enum(UI_SCALES).default('100'),
	motion: z.enum(MOTIONS).default('system'),
	toolDock: z.enum(TOOL_DOCKS).default('dock'),
	locale: z.string().default(BROWSER_LOCALE),
	headerPrice: z.boolean().default(true),
	headerStatus: z.boolean().default(true),
	ranges: z.array(z.enum(RANGE_IDS)).default([...RANGE_IDS]),
	feedStatus: z.boolean().default(true),
})

export const chartSettingsSchema = z.object({
	symbol: symbolSchema.prefault({}),
	statusLine: statusLineSchema.prefault({}),
	scales: scalesSchema.prefault({}),
	canvas: canvasSchema.prefault({}),
	alerts: alertsSchema.prefault({}),
	interface: interfaceSchema.prefault({}),
})

export type ChartSettings = z.infer<typeof chartSettingsSchema>
export type SettingsGroup = keyof ChartSettings
export type Visibility = (typeof VISIBILITIES)[number]
export type DateFormat = (typeof DATE_FORMATS)[number]

export const DEFAULT_SETTINGS: ChartSettings = chartSettingsSchema.parse({})

export const parseSettings = (raw: unknown): ChartSettings => {
	const parsed = chartSettingsSchema.safeParse(raw)
	return parsed.success ? parsed.data : DEFAULT_SETTINGS
}

export const patchSettings = <Group extends SettingsGroup>(
	settings: ChartSettings,
	group: Group,
	patch: Partial<ChartSettings[Group]>,
): ChartSettings => ({ ...settings, [group]: { ...settings[group], ...patch } })

export const resetGroup = (settings: ChartSettings, group: SettingsGroup): ChartSettings => ({
	...settings,
	[group]: DEFAULT_SETTINGS[group],
})
