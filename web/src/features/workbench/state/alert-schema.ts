import { z } from 'zod'

import { PRICE_SIDES } from '../api/chart-api'
import { RESOLUTION_CODES } from '../engine/resolutions'

import { paramValueSchema } from './param-schema'

export const ALERT_TRIGGERS = ['once', 'perBar', 'perBarClose'] as const
export const PRICE_DIRECTIONS = ['crossing', 'up', 'down'] as const
export const SCRIPT_SOURCES = ['alerts', 'orders'] as const

const priceConditionSchema = z.object({
	kind: z.literal('price'),
	level: z.number(),
	direction: z.enum(PRICE_DIRECTIONS),
})

const scriptConditionSchema = z.object({
	kind: z.literal('script'),
	scriptId: z.string(),
	source: z.enum(SCRIPT_SOURCES),
	title: z.string().optional(),
	params: z.record(z.string(), paramValueSchema),
})

export const alertConditionSchema = z.discriminatedUnion('kind', [
	priceConditionSchema,
	scriptConditionSchema,
])

export const alertRuleSchema = z.object({
	id: z.string(),
	name: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	resolution: z.enum(RESOLUTION_CODES),
	price: z.enum(PRICE_SIDES),
	condition: alertConditionSchema,
	trigger: z.enum(ALERT_TRIGGERS),
	message: z.string().default(''),
	enabled: z.boolean(),
	createdAt: z.number(),
	seen: z.number().optional(),
	reference: z.number().optional(),
	firedBar: z.number().optional(),
	fired: z.number().default(0),
})

export const alertLogSchema = z.object({
	id: z.string(),
	ruleId: z.string(),
	name: z.string(),
	symbol: z.string(),
	barTime: z.number(),
	firedAt: z.number(),
	message: z.string(),
})

export const alertOptionsSchema = z.object({
	sound: z.boolean(),
	notify: z.boolean(),
})

export type AlertCondition = z.infer<typeof alertConditionSchema>
export type PriceCondition = z.infer<typeof priceConditionSchema>
export type ScriptCondition = z.infer<typeof scriptConditionSchema>
export type AlertRule = z.infer<typeof alertRuleSchema>
export type AlertLogEntry = z.infer<typeof alertLogSchema>
export type AlertOptions = z.infer<typeof alertOptionsSchema>
export type AlertTrigger = (typeof ALERT_TRIGGERS)[number]
export type PriceDirection = (typeof PRICE_DIRECTIONS)[number]
export type ScriptSource = (typeof SCRIPT_SOURCES)[number]
export type Cursor = Pick<AlertRule, 'seen' | 'reference' | 'firedBar'>

export const DEFAULT_ALERT_OPTIONS: AlertOptions = { sound: true, notify: false }
