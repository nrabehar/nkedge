import { z } from 'zod'

import { PRICE_SIDES } from '../api/chart-api'
import { resolutionSchema } from '../engine/resolutions'

import { paramValueSchema } from './param-schema'

const ALERT_TRIGGERS = ['once', 'perBar', 'perBarClose'] as const
const PRICE_DIRECTIONS = ['crossing', 'up', 'down'] as const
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

const alertConditionSchema = z.discriminatedUnion('kind', [
	priceConditionSchema,
	scriptConditionSchema,
])

export const alertRuleSchema = z.object({
	id: z.string(),
	name: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	resolution: resolutionSchema,
	price: z.enum(PRICE_SIDES),
	condition: alertConditionSchema,
	trigger: z.enum(ALERT_TRIGGERS),
	message: z.string().default(''),
	enabled: z.boolean(),
})

export type ScriptCondition = z.infer<typeof scriptConditionSchema>
export type AlertRule = z.infer<typeof alertRuleSchema>
