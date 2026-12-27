import { z } from 'zod'

import { http } from '$api/http-client'

export const FACTORS = ['surprise', 'rates', 'expectations', 'risk', 'positioning', 'tone'] as const
export type Factor = (typeof FACTORS)[number]

const factorValues = z.partialRecord(z.enum(FACTORS), z.number())

const driverSchema = z.object({
	factor: z.string(),
	title: z.string(),
	at: z.string(),
	value: z.number(),
})

const weightsSchema = z.record(z.enum(FACTORS), z.number())

const boardSchema = z.object({
	computedAt: z.string().nullable(),
	weights: weightsSchema,
	subjects: z.array(
		z.object({
			subject: z.string(),
			score: z.number(),
			factors: factorValues,
			drivers: z.array(driverSchema),
		}),
	),
})
export type BiasBoard = z.infer<typeof boardSchema>

const instrumentBiasSchema = z.object({
	symbol: z.string(),
	pair: z.object({ base: z.string(), quote: z.string() }),
	computedAt: z.string().nullable(),
	score: z.number(),
	contributions: factorValues,
	drivers: z.array(driverSchema),
	blackout: z
		.object({
			title: z.string(),
			subject: z.string(),
			scheduledAt: z.string(),
			until: z.string(),
		})
		.nullable(),
})
export type InstrumentBias = z.infer<typeof instrumentBiasSchema>

const eventSchema = z.object({
	id: z.string(),
	code: z.string(),
	title: z.string(),
	subject: z.string(),
	importance: z.number(),
	scheduledAt: z.string(),
	period: z.string().nullable(),
	unit: z.string().nullable(),
	actual: z.number().nullable(),
	forecast: z.number().nullable(),
	previous: z.number().nullable(),
	firstActual: z.number().nullable(),
	actualAt: z.string().nullable(),
	source: z.string(),
})
export type MacroEvent = z.infer<typeof eventSchema>

const healthSchema = z.object({
	lastAttemptAt: z.string().nullable(),
	lastSuccessAt: z.string().nullable(),
	failures: z.number(),
	lastError: z.string().nullable(),
	nextRunAt: z.string().nullable(),
	backfilledFrom: z.string().nullable(),
})

const sourceSchema = z.object({
	id: z.string(),
	name: z.string(),
	connector: z.string(),
	kind: z.string().nullable(),
	config: z.record(z.string(), z.string()),
	enabled: z.boolean(),
	seriesCount: z.number(),
	health: healthSchema.nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
})
export type MacroSource = z.infer<typeof sourceSchema>

const validationSchema = z.object({
	factor: z.string(),
	horizonMinutes: z.number(),
	computedAt: z.string(),
	samples: z.number(),
	ic: z.number(),
	tStat: z.number(),
	hitRate: z.number(),
	passed: z.boolean(),
	folds: z.array(
		z.object({ from: z.string(), to: z.string(), samples: z.number(), ic: z.number() }),
	),
})
export type Validation = z.infer<typeof validationSchema>

const biasSettingsSchema = z
	.object({
		weights: weightsSchema,
		validation: z
			.object({
				enforce: z.boolean(),
				gateHorizonMinutes: z.number(),
				horizonsMinutes: z.array(z.number()),
				minIc: z.number(),
				minTStat: z.number(),
			})
			.loose(),
		blackout: z.object({
			minImportance: z.number(),
			beforeMinutes: z.number(),
			afterMinutes: z.number(),
		}),
		tone: z.object({ useAi: z.boolean(), preferAi: z.boolean() }).loose(),
	})
	.loose()
export type BiasSettings = z.infer<typeof biasSettingsSchema>

export const AI_KINDS = ['openai', 'anthropic', 'gemini'] as const

const limitsSchema = z.object({
	requestsPerMinute: z.number().optional(),
	tokensPerMinute: z.number().optional(),
	requestsPerDay: z.number().optional(),
	tokensPerDay: z.number().optional(),
})
export type AiLimits = z.infer<typeof limitsSchema>

const providerSchema = z.object({
	id: z.string(),
	name: z.string(),
	kind: z.string(),
	baseUrl: z.string().nullable(),
	model: z.string(),
	apiKey: z.string(),
	account: z.string(),
	priority: z.number(),
	limits: limitsSchema,
	enabled: z.boolean(),
	cooldownUntil: z.string().nullable(),
	lastError: z.string().nullable(),
	sharedAccount: z.boolean(),
	usage: z.object({
		calls: z.number(),
		failures: z.number(),
		inputTokens: z.number(),
		outputTokens: z.number(),
	}),
})
export type AiProvider = z.infer<typeof providerSchema>

export type NewProvider = {
	name: string
	kind: (typeof AI_KINDS)[number]
	baseUrl: string | null
	model: string
	apiKey: string
	account: string
	priority: number
	limits: AiLimits
}

const empty = z.undefined()
const created = z.object({ id: z.string() })

export const fundamentalsApi = {
	board: () => http.get('/v1/macro/bias', { schema: boardSchema }),
	instrument: (id: string) =>
		http.get(`/v1/macro/bias/instruments/${id}`, { schema: instrumentBiasSchema }),
	events: (subjects: string, from: string, to: string) =>
		http.get('/v1/macro/events', {
			schema: z.array(eventSchema),
			query: { subjects, from, to, minImportance: 2, limit: 200 },
		}),
	sources: () => http.get('/v1/macro/admin/sources', { schema: z.array(sourceSchema) }),
	updateSource: (id: string, body: { enabled: boolean }) =>
		http.patch(`/v1/macro/admin/sources/${id}`, { schema: sourceSchema, body }),
	runSource: (id: string) => http.post(`/v1/macro/admin/sources/${id}/run`, { schema: empty }),
	validations: () =>
		http.get('/v1/macro/admin/bias/validations', { schema: z.array(validationSchema) }),
	biasSettings: () => http.get('/v1/macro/admin/bias/settings', { schema: biasSettingsSchema }),
	saveBiasSettings: (body: Partial<BiasSettings>) =>
		http.put('/v1/macro/admin/bias/settings', { schema: biasSettingsSchema, body }),
	providers: () => http.get('/v1/macro/admin/ai/providers', { schema: z.array(providerSchema) }),
	createProvider: (body: NewProvider) =>
		http.post('/v1/macro/admin/ai/providers', { schema: created, body }),
	updateProvider: (id: string, body: { enabled: boolean }) =>
		http.patch(`/v1/macro/admin/ai/providers/${id}`, { schema: empty, body }),
	removeProvider: (id: string) =>
		http.delete(`/v1/macro/admin/ai/providers/${id}`, { schema: empty }),
	testProvider: (id: string) =>
		http.post(`/v1/macro/admin/ai/providers/${id}/test`, {
			schema: z.object({ ok: z.boolean(), model: z.string() }),
		}),
}
