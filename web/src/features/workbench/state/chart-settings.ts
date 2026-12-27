import { z } from 'zod'

import { CHART_FONT_IDS } from '@/shared/charts/chart-options'

import { RANGE_IDS } from '../engine/ranges'
import { REPLAY_SPEEDS } from '../engine/replay'

export const VISIBILITIES = ['always', 'hover', 'never'] as const
export const TITLE_MODES = ['hidden', 'description', 'ticker', 'both'] as const
export const LABEL_MODES = ['hidden', 'value', 'line', 'valueLine'] as const
export const LINE_MODES = ['hidden', 'line'] as const
export const WATERMARKS = ['hidden', 'symbol', 'symbolInterval'] as const
export const NEWS_LEVELS = ['off', 'major', 'all'] as const
export const DATE_FORMATS = ['dMonYy', 'isoDate', 'dmy', 'mdy'] as const
export const COLOR_VISIONS = ['standard', 'contrast'] as const
export const BROWSER_ZONE = 'browser'
export const BROWSER_LOCALE = 'browser'
export const UI_SCALES = ['87.5', '100', '112.5', '125', '150'] as const
export const MOTIONS = ['system', 'reduce'] as const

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
export const MAX_HANDLE_SIZE = 16
export const MAX_REACH = 40
export const MAX_COMPARE = 20
export const MAX_PALETTE = 12
export const MIN_REPLAY_STEP = 50
export const MAX_REPLAY_STEP = 10_000
export const MIN_PITCH = 100
export const MAX_PITCH = 4000
export const MIN_SOUND_LENGTH = 50
export const MAX_SOUND_LENGTH = 3000
export const MAX_POLL_SECONDS = 3600
export const MIN_EDITOR_FONT = 10
export const MAX_EDITOR_FONT = 28
export const MAX_COMMAND_RESULTS = 20
export const MAX_UNDO_STEPS = 1000
export const MAX_SAVED = 200

const percent = (value: number) => z.number().min(0).max(100).default(value)
const rgba = z.number().int().min(0).max(0xffffffff)
const paint = (value: number) => rgba.default(value)
const seconds = (min: number, value: number) =>
	z.number().int().min(min).max(MAX_POLL_SECONDS).default(value)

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
	title: z.enum(TITLE_MODES).default('hidden'),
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
	news: z.enum(NEWS_LEVELS).default('major'),
	dayOfWeek: z.boolean().default(true),
	dateFormat: z.enum(DATE_FORMATS).default('dMonYy'),
	hours12: z.boolean().default(false),
})

const canvasSchema = z.object({
	vertGrid: z.boolean().default(true),
	horzGrid: z.boolean().default(true),
	sessions: z.boolean().default(false),
	tokyoColor: paint(0xa855f712),
	londonColor: paint(0x06b6d412),
	newYorkColor: paint(0xf9731612),
	cursorLines: z.boolean().default(true),
	cursorReadout: z.boolean().default(true),
	lensReach: z.number().int().min(0).max(MAX_LENS_REACH).default(12),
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
	font: z.enum(CHART_FONT_IDS).default('data'),
	markerColor: paint(0xf59e0bff),
	levelColor: paint(0x787b86ff),
	drawingAccent: paint(0x2962ffff),
	penColor: paint(0xe62828ff),
	cursorInk: paint(0xffffffff),
	cursorHalo: paint(0x131722d9),
	compareColors: z
		.array(rgba)
		.min(1)
		.max(MAX_PALETTE)
		.default([0xf59e0bff, 0xa855f7ff, 0x06b6d4ff, 0xec4899ff, 0x84cc16ff, 0xf97316ff]),
	handleSize: z.number().int().min(2).max(MAX_HANDLE_SIZE).default(5),
	handleReach: z.number().int().min(2).max(MAX_REACH).default(8),
	lineReach: z.number().int().min(1).max(MAX_REACH).default(5),
})

const tradingSchema = z.object({
	winColor: paint(0x26a69aff),
	lossColor: paint(0xef5350ff),
	orderShare: z.number().min(1).max(100).default(10),
	maxCompare: z.number().int().min(1).max(MAX_COMPARE).default(6),
	replaySpeed: z.literal(REPLAY_SPEEDS).default(1),
	replayStep: z.number().int().min(MIN_REPLAY_STEP).max(MAX_REPLAY_STEP).default(1000),
	holdOut: z.number().int().min(0).max(90).default(0),
})

const dataSchema = z.object({
	pageSize: z.number().int().min(50).default(600),
	reconcile: seconds(5, 60),
	extraBars: z.number().int().min(50).default(1500),
	refresh: seconds(2, 15),
	searchResults: z.number().int().min(5).default(200),
	undoSteps: z.number().int().min(10).max(MAX_UNDO_STEPS).default(100),
	savedLayouts: z.number().int().min(1).max(MAX_SAVED).default(20),
	savedTemplates: z.number().int().min(1).max(MAX_SAVED).default(30),
})

const alertsSchema = z.object({
	lines: z.boolean().default(true),
	onlyActive: z.boolean().default(true),
	pitch: z.number().int().min(MIN_PITCH).max(MAX_PITCH).default(880),
	volume: percent(20),
	length: z.number().int().min(MIN_SOUND_LENGTH).max(MAX_SOUND_LENGTH).default(450),
	poll: seconds(2, 10),
})

const interfaceSchema = z.object({
	scale: z.enum(UI_SCALES).default('100'),
	motion: z.enum(MOTIONS).default('system'),
	locale: z.string().default(BROWSER_LOCALE),
	headerPrice: z.boolean().default(true),
	headerStatus: z.boolean().default(true),
	ranges: z.array(z.enum(RANGE_IDS)).default([...RANGE_IDS]),
	feedStatus: z.boolean().default(true),
	editorFont: z.number().int().min(MIN_EDITOR_FONT).max(MAX_EDITOR_FONT).default(13),
	commandResults: z.number().int().min(1).max(MAX_COMMAND_RESULTS).default(6),
})

export const chartSettingsSchema = z.object({
	symbol: symbolSchema.prefault({}),
	statusLine: statusLineSchema.prefault({}),
	scales: scalesSchema.prefault({}),
	canvas: canvasSchema.prefault({}),
	alerts: alertsSchema.prefault({}),
	trading: tradingSchema.prefault({}),
	data: dataSchema.prefault({}),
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
