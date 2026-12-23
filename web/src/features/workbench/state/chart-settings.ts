import { z } from 'zod'

export const VISIBILITIES = ['always', 'hover', 'never'] as const
export const TITLE_MODES = ['description', 'ticker', 'both'] as const
export const LABEL_MODES = ['hidden', 'value', 'line', 'valueLine'] as const
export const LINE_MODES = ['hidden', 'line'] as const
export const WATERMARKS = ['hidden', 'symbol', 'symbolInterval'] as const
export const DATE_FORMATS = ['dMonYy', 'isoDate', 'dmy', 'mdy'] as const
export const COLOR_VISIONS = ['standard', 'contrast'] as const
export const BROWSER_ZONE = 'browser'

export const MIN_TEXT_SIZE = 9
export const MAX_TEXT_SIZE = 20
export const MAX_PRECISION = 10
export const MAX_MARGIN = 45
export const MAX_LENS_REACH = 200
export const MAX_RIGHT_BARS = 200

const percent = (value: number) => z.number().min(0).max(100).default(value)

const symbolSchema = z.object({
	colorByPrevClose: z.boolean().default(false),
	body: z.boolean().default(true),
	borders: z.boolean().default(true),
	wick: z.boolean().default(true),
	precision: z.number().int().min(0).max(MAX_PRECISION).nullable().default(null),
	timezone: z.string().default(BROWSER_ZONE),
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
	livePulse: z.boolean().default(true),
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
})

const alertsSchema = z.object({
	lines: z.boolean().default(true),
	onlyActive: z.boolean().default(true),
})

export const chartSettingsSchema = z.object({
	symbol: symbolSchema.prefault({}),
	statusLine: statusLineSchema.prefault({}),
	scales: scalesSchema.prefault({}),
	canvas: canvasSchema.prefault({}),
	alerts: alertsSchema.prefault({}),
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
