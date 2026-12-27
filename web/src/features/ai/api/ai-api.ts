import { z } from 'zod'

import { http } from '$api/http-client'

export const AI_KINDS = ['openai', 'anthropic', 'gemini'] as const
export type AiKind = (typeof AI_KINDS)[number]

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
	live: z.object({
		inFlight: z.number(),
		slots: z.number(),
		latencyMs: z.number(),
		reliability: z.number(),
		agreement: z.number(),
		headroom: z.number(),
	}),
})
export type AiProvider = z.infer<typeof providerSchema>

const callSchema = z.object({
	id: z.string(),
	provider: z.string(),
	purpose: z.string(),
	role: z.string(),
	status: z.string(),
	inputTokens: z.number(),
	outputTokens: z.number(),
	latencyMs: z.number(),
	error: z.string().nullable(),
	at: z.string(),
})

const purposeSchema = z.object({
	purpose: z.string(),
	calls: z.number(),
	failures: z.number(),
	inputTokens: z.number(),
	outputTokens: z.number(),
	lastAt: z.string(),
	strategy: z.discriminatedUnion('mode', [
		z.object({ mode: z.literal('fastest') }),
		z.object({ mode: z.literal('consensus'), voters: z.number() }),
	]),
	hedges: z.number(),
	retries: z.number(),
})

const purposeSettingsSchema = z.object({ voters: z.number(), providerIds: z.array(z.string()) })
export type PurposeSettings = z.infer<typeof purposeSettingsSchema>

const settingsSchema = z.object({
	purposes: z.record(z.string(), purposeSettingsSchema),
	requestTimeoutSeconds: z.number(),
	rateLimitPauseSeconds: z.number(),
	outagePauseSeconds: z.number(),
	refusedKeyPauseMinutes: z.number(),
	parallelCalls: z.number(),
	maxParallelCalls: z.number(),
	raceMinSeconds: z.number(),
	raceMaxSeconds: z.number(),
	spareQuotaPercent: z.number(),
})
export type AiSettings = z.infer<typeof settingsSchema>

const secretSchema = z.object({ name: z.string(), hint: z.string() })

export type NewProvider = {
	name: string
	kind: AiKind
	baseUrl: string | null
	model: string
	apiKey: string
	account: string
	limits: AiLimits
}

export type ProviderPatch = Partial<NewProvider & Pick<AiProvider, 'enabled'>>

export type ModelsLookup = { kind: AiKind; baseUrl: string | null; apiKey: string }

const empty = z.undefined()

export const aiApi = {
	providers: () => http.get('/v1/ai/admin/providers', { schema: z.array(providerSchema) }),
	createProvider: (body: NewProvider) =>
		http.post('/v1/ai/admin/providers', { schema: z.object({ id: z.string() }), body }),
	updateProvider: (id: string, body: ProviderPatch) =>
		http.patch(`/v1/ai/admin/providers/${id}`, { schema: empty, body }),
	removeProvider: (id: string) => http.delete(`/v1/ai/admin/providers/${id}`, { schema: empty }),
	testProvider: (id: string) =>
		http.post(`/v1/ai/admin/providers/${id}/test`, {
			schema: z.object({ ok: z.boolean(), model: z.string() }),
		}),
	probe: (body: ModelsLookup & { model: string }) =>
		http.post('/v1/ai/admin/probe', { schema: z.object({ ok: z.boolean() }), body }),
	models: (body: ModelsLookup) =>
		http.post('/v1/ai/admin/models', {
			schema: z.object({ models: z.array(z.string()) }),
			body,
		}),
	settings: () => http.get('/v1/ai/admin/settings', { schema: settingsSchema }),
	saveSettings: (body: Partial<AiSettings>) =>
		http.patch('/v1/ai/admin/settings', { schema: settingsSchema, body }),
	purposes: () => http.get('/v1/ai/admin/purposes', { schema: z.array(purposeSchema) }),
	calls: (purpose: string | undefined) =>
		http.get('/v1/ai/admin/calls', {
			schema: z.array(callSchema),
			query: { limit: 100, purpose },
		}),
	secrets: () => http.get('/v1/admin/secrets', { schema: z.array(secretSchema) }),
	saveSecret: (name: string, value: string) =>
		http.put(`/v1/admin/secrets/${name}`, { schema: secretSchema, body: { value } }),
}
