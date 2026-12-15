import { z } from 'zod'

import { PRICE_SIDES } from '../api/chart-api'
import { RESOLUTION_CODES } from '../engine/resolutions'

export const CHART_TYPES = [
	'candles',
	'hollow',
	'bars',
	'heikin',
	'line',
	'area',
	'baseline',
] as const

const paramValueSchema = z.union([z.number(), z.boolean(), z.string()])

const indicatorSchema = z.object({
	id: z.string(),
	scriptId: z.string(),
	params: z.record(z.string(), paramValueSchema),
	visible: z.boolean(),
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
})

export const workbenchStateSchema = z.object({
	instrumentId: z.string().optional(),
	resolution: z.enum(RESOLUTION_CODES),
	chartType: z.enum(CHART_TYPES),
	volume: z.boolean(),
	price: z.enum(PRICE_SIDES),
	indicators: z.array(indicatorSchema),
	scripts: z.array(userScriptSchema),
	watchlist: z.array(watchItemSchema),
	panels: z.object({ watchlist: z.boolean(), editor: z.boolean() }),
	editing: z.string().optional(),
})

export type WorkbenchState = z.infer<typeof workbenchStateSchema>
export type ChartKind = WorkbenchState['chartType']
export type IndicatorInstance = WorkbenchState['indicators'][number]
export type UserScript = WorkbenchState['scripts'][number]
export type WatchItem = WorkbenchState['watchlist'][number]

export const DEFAULT_STATE: WorkbenchState = {
	resolution: 'H1',
	chartType: 'candles',
	volume: true,
	price: 'bid',
	indicators: [],
	scripts: [],
	watchlist: [],
	panels: { watchlist: true, editor: false },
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
	indicators: [...state.indicators, { id, scriptId, params: {}, visible: true }],
})

export const removeIndicator = (state: WorkbenchState, id: string): WorkbenchState => ({
	...state,
	indicators: state.indicators.filter((item) => item.id !== id),
})

export const updateIndicator = (
	state: WorkbenchState,
	id: string,
	change: Partial<Omit<IndicatorInstance, 'id'>>,
): WorkbenchState => ({
	...state,
	indicators: state.indicators.map((item) => (item.id === id ? { ...item, ...change } : item)),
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
	editing: state.editing === id ? undefined : state.editing,
})

export const toggleWatch = (state: WorkbenchState, item: WatchItem): WorkbenchState => ({
	...state,
	watchlist: state.watchlist.some((entry) => entry.id === item.id)
		? state.watchlist.filter((entry) => entry.id !== item.id)
		: [...state.watchlist, item],
})
