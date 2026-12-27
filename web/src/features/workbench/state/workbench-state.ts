import { z } from 'zod'

import { PRICE_SIDES } from '../api/chart-api'
import { resolutionSchema } from '../engine/resolutions'

import {
	alertLogSchema,
	alertOptionsSchema,
	alertRuleSchema,
	DEFAULT_ALERT_OPTIONS,
} from './alert-schema'
import { paramValueSchema } from './param-schema'
import { newAccount, paperSchema } from './paper-schema'

export const SCALE_MODES = ['normal', 'percent', 'indexed', 'log'] as const
export const MAGNET_MODES = ['weak', 'strong'] as const
const DEFAULT_DRAWING_OPTIONS = {
	magnet: false,
	magnetMode: 'weak' as const,
	snapIndicators: false,
	hidden: false,
	stay: false,
	locked: false,
	lockIndicators: false,
	favorites: true,
}
export const CURSORS = [
	'cross',
	'horizontal',
	'vertical',
	'dot',
	'arrow',
	'demonstration',
	'magic',
	'eraser',
] as const

export const CHART_TYPES = [
	'candles',
	'hollow',
	'bars',
	'heikin',
	'renko',
	'linebreak',
	'range',
	'kagi',
	'pointfigure',
	'line',
	'markers',
	'stepline',
	'area',
	'baseline',
	'columns',
	'highlow',
] as const

const strategyPropertiesSchema = z.object({
	capital: z.number(),
	commission: z.number(),
	slippage: z.number(),
	size: z.number(),
	sizing: z.enum(['percent', 'units', 'cash']),
	pyramiding: z.number(),
	leverage: z.number(),
	fill: z.enum(['nextOpen', 'close']),
	allow: z.enum(['both', 'long', 'short']),
	maxDrawdown: z.number(),
	maxDailyLoss: z.number(),
	maxLossStreak: z.number(),
	maxDailyOrders: z.number(),
	maintenance: z.number(),
})

const indicatorSchema = z.object({
	id: z.string(),
	scriptId: z.string(),
	params: z.record(z.string(), paramValueSchema),
	visible: z.boolean(),
	locked: z.boolean().default(false),
	properties: strategyPropertiesSchema.partial().optional(),
})

const templateSchema = z.object({
	id: z.string(),
	name: z.string(),
	chartType: z.enum(CHART_TYPES),
	volume: z.boolean(),
	scale: z.enum(SCALE_MODES),
	indicators: z.array(indicatorSchema.omit({ id: true, locked: true })),
})

export const LAYOUTS = [
	'single',
	'cols2',
	'rows2',
	'cols3',
	'rows3',
	'grid4',
	'grid6',
	'grid8',
] as const

const paneSchema = z.object({
	instrumentId: z.string().optional(),
	resolution: resolutionSchema,
	chartType: z.enum(CHART_TYPES),
})

const syncSchema = z.object({
	symbol: z.boolean(),
	interval: z.boolean(),
	cursor: z.boolean().default(true),
	indicators: z.boolean().default(true),
	drawings: z.boolean().default(true),
})

const savedLayoutSchema = z.object({
	id: z.string(),
	name: z.string(),
	layout: z.enum(LAYOUTS),
	panes: z.array(paneSchema),
	sync: syncSchema,
	instrumentId: z.string().optional(),
	resolution: resolutionSchema,
})

const anchorSchema = z.tuple([z.number(), z.number()])

const drawingSchema = z.object({
	id: z.string(),
	scriptId: z.string(),
	anchors: z.record(z.string(), anchorSchema),
	params: z.record(z.string(), paramValueSchema),
	visible: z.boolean(),
	locked: z.boolean(),
})

const userScriptSchema = z.object({
	id: z.string(),
	name: z.string(),
	source: z.string(),
})

const watchItemSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	name: z.string(),
	type: z.string().optional(),
})

export const WATCH_SORTS = ['mine', 'name', 'rise', 'fall'] as const

const watchListSchema = z.object({
	id: z.string(),
	name: z.string(),
	members: z.array(z.string()),
})

const watchViewSchema = z.object({
	list: z.string().optional(),
	sort: z.enum(WATCH_SORTS),
})

export const workbenchStateSchema = z.object({
	instrumentId: z.string().optional(),
	resolution: resolutionSchema,
	chartType: z.enum(CHART_TYPES),
	volume: z.boolean(),
	price: z.enum(PRICE_SIDES),
	scale: z.enum(SCALE_MODES).default('normal'),
	currency: z.string().optional(),
	scaleOptions: z
		.object({ auto: z.boolean(), invert: z.boolean() })
		.transform((options) => ({ ...options, auto: true }))
		.default({ auto: true, invert: false }),
	indicators: z.array(indicatorSchema),
	scripts: z.array(userScriptSchema),
	watchlist: z.array(watchItemSchema),
	watchlists: z.array(watchListSchema).default([]),
	watchView: watchViewSchema.default({ sort: 'mine' }),
	drawings: z.record(z.string(), z.array(drawingSchema)).default({}),
	drawingOptions: z
		.object({
			magnet: z.boolean(),
			magnetMode: z.enum(MAGNET_MODES).default('weak'),
			snapIndicators: z.boolean().default(false),
			hidden: z.boolean(),
			stay: z.boolean().default(false),
			locked: z.boolean().default(false),
			lockIndicators: z.boolean().default(false),
			favorites: z.boolean().default(true),
		})
		.default(DEFAULT_DRAWING_OPTIONS),
	cursor: z.enum(CURSORS).default('cross'),
	favorites: z.array(z.string()).default([]),
	compare: z.array(watchItemSchema).default([]),
	templates: z.array(templateSchema).default([]),
	alerts: z.array(alertRuleSchema).default([]),
	alertLog: z.array(alertLogSchema).default([]),
	alertOptions: alertOptionsSchema.default(DEFAULT_ALERT_OPTIONS),
	panels: z.object({
		watchlist: z.boolean(),
		editor: z.boolean(),
		tester: z.boolean().default(false),
		alerts: z.boolean().default(false),
		objects: z.boolean().default(false),
		data: z.boolean().default(false),
		info: z.boolean().default(false),
		paper: z.boolean().default(false),
		signals: z.boolean().default(false),
		analysis: z.boolean().default(false),
		fundamentals: z.boolean().default(false),
	}),
	editing: z.string().optional(),
	layout: z.enum(LAYOUTS).default('single'),
	panes: z.array(paneSchema).default([]),
	sync: syncSchema.default({
		symbol: false,
		interval: true,
		cursor: true,
		indicators: true,
		drawings: true,
	}),
	layouts: z.array(savedLayoutSchema).default([]),
	paper: paperSchema.default(newAccount()),
})

export type WorkbenchState = z.infer<typeof workbenchStateSchema>
export type ChartKind = WorkbenchState['chartType']
export type IndicatorInstance = WorkbenchState['indicators'][number]
export type UserScript = WorkbenchState['scripts'][number]
export type WatchItem = WorkbenchState['watchlist'][number]
export type WatchList = WorkbenchState['watchlists'][number]
export type WatchSort = WorkbenchState['watchView']['sort']
export type Template = WorkbenchState['templates'][number]
export type ScaleOptions = WorkbenchState['scaleOptions']
export type CursorMode = WorkbenchState['cursor']
export type LayoutId = WorkbenchState['layout']
export type SavedLayout = WorkbenchState['layouts'][number]
export type PaneState = WorkbenchState['panes'][number]
export type Drawing = z.infer<typeof drawingSchema>
export type Anchors = Drawing['anchors']

export const DEFAULT_STATE: WorkbenchState = {
	resolution: 'H1',
	chartType: 'candles',
	volume: true,
	price: 'bid',
	scale: 'normal',
	scaleOptions: { auto: true, invert: false },
	indicators: [],
	scripts: [],
	watchlist: [],
	watchlists: [],
	watchView: { sort: 'mine' },
	drawings: {},
	drawingOptions: DEFAULT_DRAWING_OPTIONS,
	cursor: 'cross',
	favorites: [],
	compare: [],
	templates: [],
	alerts: [],
	alertLog: [],
	alertOptions: DEFAULT_ALERT_OPTIONS,
	panels: {
		watchlist: false,
		editor: false,
		tester: false,
		alerts: false,
		objects: false,
		data: false,
		info: false,
		paper: false,
		signals: false,
		analysis: false,
		fundamentals: false,
	},
	layout: 'single',
	panes: [],
	sync: { symbol: false, interval: true, cursor: true, indicators: true, drawings: true },
	layouts: [],
	paper: newAccount(),
}

export const parseState = (raw: unknown): WorkbenchState => {
	const parsed = workbenchStateSchema.safeParse(raw)
	return parsed.success ? parsed.data : DEFAULT_STATE
}

export const addIndicator = (
	state: WorkbenchState,
	scriptId: string,
	id: string,
): WorkbenchState => ({
	...state,
	indicators: [...state.indicators, { id, scriptId, params: {}, visible: true, locked: false }],
})

export const isIndicatorLocked = (state: WorkbenchState, item: IndicatorInstance): boolean =>
	item.locked || state.drawingOptions.lockIndicators

export const lockedIndicatorIds = (
	indicators: readonly IndicatorInstance[],
	lockAll: boolean,
): ReadonlySet<string> =>
	new Set(indicators.filter((item) => lockAll || item.locked).map((item) => item.id))

export const removeIndicator = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	indicators: state.indicators.filter((item) => item.id !== id || isIndicatorLocked(state, item)),
})

export const updateIndicator = (
	state: WorkbenchState,
	id: string,
	change: Partial<Omit<IndicatorInstance, 'id'>>,
): WorkbenchState => ({
	...state,
	indicators: state.indicators.map((item) => {
		if (item.id !== id) return item
		if (!isIndicatorLocked(state, item)) return { ...item, ...change }
		const { visible = item.visible, locked = item.locked } = change
		return { ...item, visible, locked }
	}),
})

export const saveScript = (state: WorkbenchState, script: UserScript): WorkbenchState => ({
	...state,
	scripts: state.scripts.some((item) => item.id === script.id)
		? state.scripts.map((item) => (item.id === script.id ? script : item))
		: [...state.scripts, script],
})

export const deleteScript = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	scripts: state.scripts.filter((item) => item.id !== id),
	indicators: state.indicators.filter((item) => item.scriptId !== id),
	alerts: state.alerts.filter(
		(rule) => rule.condition.kind !== 'script' || rule.condition.scriptId !== id,
	),
	drawings: Object.fromEntries(
		Object.entries(state.drawings).map(([instrument, items]) => [
			instrument,
			items.filter((item) => item.scriptId !== id),
		]),
	),
	editing: state.editing === id ? undefined : state.editing,
})

const NO_DRAWINGS: Drawing[] = []

export const drawingsOf = (state: WorkbenchState, instrumentId: string | undefined): Drawing[] =>
	instrumentId === undefined ? NO_DRAWINGS : (state.drawings[instrumentId] ?? NO_DRAWINGS)

const withDrawings = (
	state: WorkbenchState,
	instrumentId: string,
	change: (items: Drawing[]) => Drawing[],
): WorkbenchState => ({
	...state,
	drawings: { ...state.drawings, [instrumentId]: change(state.drawings[instrumentId] ?? []) },
})

export const addDrawing = (
	state: WorkbenchState,
	instrumentId: string,
	drawing: Drawing,
): WorkbenchState => withDrawings(state, instrumentId, (items) => [...items, drawing])

export const updateDrawing = (
	state: WorkbenchState,
	instrumentId: string,
	id: string,
	change: Partial<Omit<Drawing, 'id'>>,
): WorkbenchState =>
	withDrawings(state, instrumentId, (items) =>
		items.map((item) => (item.id === id ? { ...item, ...change } : item)),
	)

export const removeDrawing = (
	state: WorkbenchState,
	instrumentId: string,
	id: string,
): WorkbenchState =>
	withDrawings(state, instrumentId, (items) => items.filter((item) => item.id !== id))

export const clearDrawings = (state: WorkbenchState, instrumentId: string): WorkbenchState =>
	withDrawings(state, instrumentId, () => [])

export const cloneDrawing = (
	state: WorkbenchState,
	instrumentId: string,
	id: string,
	newId: string,
): WorkbenchState =>
	withDrawings(state, instrumentId, (items) => {
		const source = items.find((item) => item.id === id)
		return source ? [...items, { ...source, id: newId, locked: false }] : items
	})
