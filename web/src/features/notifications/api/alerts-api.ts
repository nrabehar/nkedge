import { z } from 'zod'

import { http } from '$api/http-client'

export const ALERT_KINDS = [
	'price',
	'move',
	'indicator',
	'signal',
	'release',
	'bias',
	'silence',
	'scan',
] as const
export type AlertKind = (typeof ALERT_KINDS)[number]

export const PRICE_DIRECTIONS = ['crossing', 'up', 'down', 'above', 'below'] as const
export type PriceDirection = (typeof PRICE_DIRECTIONS)[number]

export const PRICE_SIDES = ['bid', 'ask', 'mid'] as const
export type PriceSide = (typeof PRICE_SIDES)[number]

export const TRIGGERS = ['once', 'perBar', 'perBarClose', 'always'] as const
export type AlertTrigger = (typeof TRIGGERS)[number]

const priceSide = z.enum(PRICE_SIDES)
const paramValue = z.union([z.number(), z.boolean(), z.string(), z.null()])

export const conditionSchema = z.discriminatedUnion('kind', [
	z.object({
		kind: z.literal('price'),
		level: z.number(),
		direction: z.enum(PRICE_DIRECTIONS),
		price: priceSide,
	}),
	z.object({
		kind: z.literal('move'),
		percent: z.number(),
		minutes: z.number(),
		direction: z.enum(['up', 'down', 'either']),
		price: priceSide,
	}),
	z.object({
		kind: z.literal('indicator'),
		scriptId: z.string(),
		scriptName: z.string(),
		script: z.string(),
		libraries: z.record(z.string(), z.string()),
		source: z.enum(['alerts', 'orders']),
		title: z.string().optional(),
		params: z.record(z.string(), paramValue),
		price: priceSide,
	}),
	z.object({
		kind: z.literal('signal'),
		events: z.enum(['new', 'closed', 'both']),
		side: z.enum(['any', 'long', 'short']),
	}),
	z.object({
		kind: z.literal('release'),
		minutes: z.number(),
		minImportance: z.number(),
		subjects: z.array(z.string()),
	}),
	z.object({
		kind: z.literal('bias'),
		turns: z.enum(['up', 'down', 'either']),
		strength: z.number(),
	}),
	z.object({ kind: z.literal('silence'), minutes: z.number() }),
	z.object({
		kind: z.literal('scan'),
		viewId: z.string(),
		viewName: z.string(),
		change: z.enum(['joins', 'leaves', 'both']),
	}),
])
export type AlertCondition = z.infer<typeof conditionSchema>
export type ConditionOf<Kind extends AlertKind> = Extract<AlertCondition, { kind: Kind }>

export const STOP_REASONS = [
	'paused',
	'done',
	'expired',
	'too_often',
	'script_error',
	'no_access',
	'list_removed',
] as const
export type StopReason = (typeof STOP_REASONS)[number]

const alertSchema = z.object({
	id: z.string(),
	name: z.string(),
	instrumentId: z.string().nullable(),
	symbol: z.string().nullable(),
	resolution: z.string().nullable(),
	condition: conditionSchema,
	trigger: z.enum(TRIGGERS),
	message: z.string(),
	urgent: z.boolean(),
	cooldownSeconds: z.number(),
	expiresAt: z.string().nullable(),
	enabled: z.boolean(),
	stopReason: z.enum(STOP_REASONS).nullable(),
	firedCount: z.number(),
	lastFiredAt: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
})
export type ServerAlert = z.infer<typeof alertSchema>

const optionsSchema = z.object({
	max: z.number(),
	active: z.number(),
	subjects: z.array(z.string()),
})

const importSchema = z.object({
	created: z.array(alertSchema),
	skipped: z.array(z.object({ name: z.string(), reason: z.string() })),
})

export type NewAlert = {
	name: string
	condition: AlertCondition
	instrumentId?: string | null
	resolution?: string | null
	trigger?: AlertTrigger
	message?: string
	urgent?: boolean
	cooldownSeconds?: number
	expiresAt?: string | null
	enabled?: boolean
}
export type AlertPatch = Partial<NewAlert>

const none = { schema: z.unknown() }

export const alertsApi = {
	list: (instrumentId?: string) =>
		http.get('/v1/alerts', {
			schema: z.array(alertSchema),
			query: { instrument: instrumentId },
		}),
	options: () => http.get('/v1/alerts/options', { schema: optionsSchema }),
	create: (alert: NewAlert) => http.post('/v1/alerts', { schema: alertSchema, body: alert }),
	importMany: (alerts: readonly NewAlert[]) =>
		http.post('/v1/alerts/import', { schema: importSchema, body: { alerts } }),
	update: ({ id, patch }: { id: string; patch: AlertPatch }) =>
		http.patch(`/v1/alerts/${id}`, { schema: alertSchema, body: patch }),
	remove: (id: string) => http.delete(`/v1/alerts/${id}`, none),
	removeMany: (ids: readonly string[]) =>
		http.post('/v1/alerts/remove', { ...none, body: { ids } }),
}
