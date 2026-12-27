import { z } from 'zod'

import { http } from '$api/http-client'

const sourceSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	provider: z.string(),
	config: z.record(z.string(), z.string()),
	enabled: z.boolean(),
	instruments: z.number(),
	updatedAt: z.coerce.date(),
})
export type AdminSource = z.infer<typeof sourceSchema>

const secretSchema = z.object({
	name: z.string(),
	hint: z.string(),
	updatedAt: z.coerce.date(),
})

const connectionSchema = z.object({ ok: z.boolean(), message: z.string().optional() })

const remoteSchema = z.object({
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	status: z.enum(['open', 'closed', 'unknown']),
	registered: z.boolean(),
})

const registerSchema = z.object({
	registered: z.array(z.string()),
	missing: z.array(z.string()),
})

export const TARGET_STATES = ['lagging', 'pending', 'backfilling', 'ok', 'disabled'] as const

const targetSchema = z.object({
	id: z.uuid(),
	instrumentId: z.uuid(),
	symbol: z.string(),
	source: z.string(),
	resolution: z.string(),
	live: z.boolean(),
	since: z.coerce.date(),
	enabled: z.boolean(),
	state: z.enum(TARGET_STATES),
	coveredFrom: z.coerce.date().nullish(),
	coveredTo: z.coerce.date().nullish(),
	lagSeconds: z.number().nullish(),
	budgetBytes: z.number().nullish(),
	retainedFrom: z.coerce.date().nullish(),
	storedBars: z.number(),
	storedBytes: z.number(),
	storedFrom: z.coerce.date().nullish(),
	storedTo: z.coerce.date().nullish(),
	measuredAt: z.coerce.date().nullish(),
})
export type AdminTarget = z.infer<typeof targetSchema>

const instrumentSchema = z.object({
	id: z.uuid(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	source: z.string(),
	tradeable: z.boolean(),
})

const providerSchema = z.object({
	type: z.string(),
	label: z.string(),
	logo: z.string().optional(),
	fields: z.array(
		z.object({
			key: z.string(),
			label: z.string(),
			secret: z.boolean(),
			required: z.boolean(),
			default: z.string().optional(),
			suggestions: z.array(z.string()).optional(),
		}),
	),
	resolutions: z.array(z.string()),
	live: z.array(z.string()),
})

const closesSchema = z.object({
	candles: z.array(z.object({ time: z.number(), close: z.number() })),
})

const marketsSchema = z.array(
	z.object({ id: z.string(), symbol: z.string(), name: z.string(), type: z.string() }),
)

const resolutionSchema = z.array(z.object({ code: z.string(), seconds: z.number().nullable() }))

const storageSchema = z.object({
	bytes: z.number(),
	bars: z.number(),
	bytesPerBar: z.number(),
	minBudget: z.number(),
	maxBudget: z.number(),
})
export type AdminStorage = z.infer<typeof storageSchema>

export type TargetPatch = { enabled?: boolean }

const empty = z.undefined()

const options = <T extends z.ZodType>(schema: T) => ({
	schema,
})

export interface NewSource {
	name: string
	provider: string
	config: Record<string, string>
}

export const adminApi = {
	providers: () => http.get('/v1/admin/providers', options(z.array(providerSchema))),
	sources: () => http.get('/v1/admin/sources', options(z.array(sourceSchema))),
	createSource: (body: NewSource) =>
		http.post('/v1/admin/sources', { ...options(sourceSchema), body }),
	updateSource: (
		id: string,
		body: { name?: string; config?: Record<string, string>; enabled?: boolean },
	) => http.patch(`/v1/admin/sources/${id}`, { ...options(sourceSchema), body }),
	deleteSource: (id: string) => http.delete(`/v1/admin/sources/${id}`, options(empty)),
	testSource: (id: string) =>
		http.post(`/v1/admin/sources/${id}/test`, { ...options(connectionSchema), body: {} }),
	remoteInstruments: (id: string, q: string) =>
		http.get(`/v1/admin/sources/${id}/remote-instruments`, {
			...options(z.array(remoteSchema)),
			query: { q: q === '' ? undefined : q },
		}),
	registerInstruments: (id: string, symbols: string[]) =>
		http.post(`/v1/admin/sources/${id}/instruments`, {
			...options(registerSchema),
			body: { symbols },
		}),
	instruments: () => http.get('/v1/admin/instruments', options(z.array(instrumentSchema))),
	secrets: () => http.get('/v1/admin/secrets', options(z.array(secretSchema))),
	saveSecret: (name: string, value: string) =>
		http.put(`/v1/admin/secrets/${encodeURIComponent(name)}`, {
			...options(secretSchema),
			body: { value },
		}),
	deleteInstrument: (id: string) => http.delete(`/v1/admin/instruments/${id}`, options(empty)),
	deleteSecret: (name: string) =>
		http.delete(`/v1/admin/secrets/${encodeURIComponent(name)}`, options(empty)),
	targets: () => http.get('/v1/admin/targets', options(z.array(targetSchema))),
	updateTarget: (id: string, body: TargetPatch) =>
		http.patch(`/v1/admin/targets/${id}`, { ...options(empty), body }),
	updateTargets: (ids: string[], patch: TargetPatch) =>
		http.patch('/v1/admin/targets', {
			...options(z.object({ updated: z.number() })),
			body: { ids, patch },
		}),
	storage: () => http.get('/v1/admin/storage', options(storageSchema)),
	setBudgets: (instrumentIds: string[], maxBytes: number | null) =>
		http.put('/v1/admin/budgets', {
			...options(z.object({ updated: z.number() })),
			body: { instrumentIds, maxBytes },
		}),
	signals: async (bars: number) =>
		new Map(
			(
				await http.get('/v1/admin/signals', {
					...options(z.array(z.object({ id: z.string(), closes: z.array(z.number()) }))),
					query: { bars },
				})
			).map((item) => [item.id, item.closes]),
		),
	createTargets: (instrumentIds: string[], resolutions: string[]) =>
		http.post('/v1/admin/targets', {
			...options(z.object({ created: z.number() })),
			body: { instrumentIds, resolutions },
		}),
	deleteTarget: (id: string) => http.delete(`/v1/admin/targets/${id}`, options(empty)),
	closes: async (instrument: string, resolution: string, limit: number) =>
		(
			await http.get('/v1/candles', {
				...options(closesSchema),
				query: { instrument, resolution, price: 'mid', limit },
			})
		).candles.map((candle) => candle.close),
	history: async (instrument: string, resolution: string, limit: number) =>
		(
			await http.get('/v1/candles', {
				...options(closesSchema),
				query: { instrument, resolution, price: 'mid', limit },
			})
		).candles,
	markets: () => http.get('/v1/instruments', options(marketsSchema)),
	resolutions: () => http.get('/v1/resolutions', options(resolutionSchema)),
}
