import { z } from 'zod'

import { http } from '$api/http-client'

export const SIGNAL_LIMIT = 200
export const HISTORY_PAGE = 25

export const FUNDAMENTAL_MODES = ['off', 'display', 'filter', 'weight'] as const

const policySchema = z.object({
	mode: z.enum(FUNDAMENTAL_MODES),
	minBias: z.number(),
	blackout: z.boolean(),
	strength: z.number(),
	minSize: z.number(),
	maxSize: z.number(),
})
export type FundamentalPolicy = z.infer<typeof policySchema>

export const DEFAULT_POLICY: FundamentalPolicy = {
	mode: 'off',
	minBias: 0.2,
	blackout: true,
	strength: 0.5,
	minSize: 0.25,
	maxSize: 1.5,
}

const verdictSchema = z.object({
	mode: z.enum(FUNDAMENTAL_MODES),
	score: z.number(),
	alignment: z.enum(['aligned', 'against', 'neutral']),
	blocked: z.boolean(),
	reason: z.enum(['blackout', 'against_bias']).nullable(),
	sizeFactor: z.number().nullable(),
	blackout: z.object({ title: z.string(), until: z.string() }).nullable(),
	computedAt: z.string().nullable(),
	factors: z.record(z.string(), z.number()).default({}),
})
export type FundamentalVerdict = z.infer<typeof verdictSchema>

export const signalSchema = z.object({
	id: z.string(),
	trackId: z.string(),
	model: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	resolution: z.string(),
	side: z.enum(['long', 'short']),
	label: z.string(),
	state: z.string(),
	late: z.boolean(),
	signaledAt: z.string(),
	orderPrice: z.number().nullable(),
	entryAt: z.string().nullable(),
	entryPrice: z.number().nullable(),
	stop: z.number().nullable(),
	target: z.number().nullable(),
	exitAt: z.string().nullable(),
	exitPrice: z.number().nullable(),
	exitReason: z.string().nullable(),
	resultPercent: z.number().nullable(),
	revisedAt: z.string().nullable(),
	fundamentals: verdictSchema.nullable().default(null),
})
export type Signal = z.infer<typeof signalSchema>

export const TRACK_STATUSES = [
	'qualifying',
	'waiting',
	'rejected',
	'trial',
	'live',
	'suspended',
	'failed',
	'retired',
] as const
export type TrackStatus = (typeof TRACK_STATUSES)[number]

const pointSchema = z.object({ time: z.number(), percent: z.number() })
export type CurvePoint = z.infer<typeof pointSchema>

const qualificationSchema = z.object({
	from: z.number(),
	to: z.number(),
	bars: z.number(),
	trades: z.number(),
	profitFactor: z.number().nullable(),
	netPercent: z.number(),
	maxDrawdownPercent: z.number(),
	foldPercents: z.array(z.number()),
	profitableFoldShare: z.number(),
	tests: z.number().default(1),
	certainty: z.number().default(0),
	requiredCertainty: z.number().default(0),
	wins: z.number().optional(),
	typicalHoldMinutes: z.number().nullable().default(null),
	longHoldMinutes: z.number().nullable().default(null),
	curve: z.array(pointSchema).default([]),
	reasons: z.array(z.string()),
})

const trackSchema = z.object({
	id: z.string(),
	model: z.string(),
	strategy: z.string().default(''),
	modelId: z.string(),
	instrumentId: z.string(),
	symbol: z.string(),
	resolution: z.string(),
	status: z.enum(TRACK_STATUSES),
	reason: z.string().nullable(),
	costPercent: z.number().nullable(),
	qualification: qualificationSchema.nullable(),
	qualifiedAt: z.string().nullable(),
	checkedAt: z.string().nullable(),
	record: z.object({
		closed: z.number(),
		wins: z.number(),
		netPercent: z.number(),
		profitFactor: z.number().nullable(),
	}),
	review: z.object({ done: z.number(), needed: z.number() }).nullable().default(null),
})
export type Qualification = z.infer<typeof qualificationSchema>
export type Track = z.infer<typeof trackSchema>

const totalsSchema = z.object({
	closed: z.number(),
	wins: z.number(),
	netPercent: z.number(),
	profitFactor: z.number().nullable(),
})

const sliceSchema = totalsSchema.extend({ key: z.string(), label: z.string() })
export type RecordSlice = z.infer<typeof sliceSchema>

const recordSchema = totalsSchema.extend({
	open: z.number(),
	averagePercent: z.number(),
	worstDropPercent: z.number(),
	from: z.string().nullable(),
	to: z.string().nullable(),
	curve: z.array(pointSchema),
	held: totalsSchema,
	late: totalsSchema,
	markets: z.array(sliceSchema),
	strategies: z.array(sliceSchema),
	resolutions: z.array(sliceSchema),
	sides: z.array(sliceSchema),
})
export type SignalRecord = z.infer<typeof recordSchema>

const detailSchema = z.object({
	signal: signalSchema,
	published: z.boolean(),
	strategy: z.object({ name: z.string(), slug: z.string() }),
	test: z
		.object({
			status: z.string(),
			trades: z.number(),
			wins: z.number().nullable(),
			profitFactor: z.number().nullable(),
			typicalHoldMinutes: z.number().nullable(),
			longHoldMinutes: z.number().nullable(),
			certainty: z.number().nullable(),
			requiredCertainty: z.number().nullable(),
		})
		.nullable(),
	path: z
		.object({
			bestPercent: z.number(),
			worstPercent: z.number(),
			prices: z.array(z.object({ time: z.number(), price: z.number() })),
		})
		.nullable(),
	releases: z.array(
		z.object({
			id: z.string(),
			title: z.string(),
			subject: z.string(),
			importance: z.number(),
			scheduledAt: z.string(),
			actual: z.number().nullable(),
			forecast: z.number().nullable(),
			previous: z.number().nullable(),
			unit: z.string().nullable(),
		}),
	),
})
export type SignalDetail = z.infer<typeof detailSchema>

export type SignalKind = 'published' | 'practice'

const paramValueSchema = z.union([z.number(), z.boolean(), z.string(), z.null()])
export type ParamValue = z.infer<typeof paramValueSchema>
export type ModelParams = Record<string, ParamValue>

const modelSchema = z.object({
	id: z.string(),
	entryId: z.string(),
	strategy: z.string(),
	name: z.string(),
	params: z.record(z.string(), paramValueSchema),
	resolutions: z.array(z.string()),
	enabled: z.boolean(),
	fundamentals: policySchema.default(DEFAULT_POLICY),
	tracks: z.record(z.string(), z.number()),
	createdAt: z.string(),
	updatedAt: z.string(),
})
export type Model = z.infer<typeof modelSchema>

const strategySchema = z.object({
	id: z.string(),
	name: z.string(),
	runnable: z.boolean(),
	problem: z.string().nullable(),
	params: z.array(
		z.object({
			name: z.string(),
			label: z.string(),
			kind: z.string(),
			defaultValue: z.unknown(),
		}),
	),
})
export type Strategy = z.infer<typeof strategySchema>
export type StrategyParam = Strategy['params'][number]

const settingsSchema = z.object({
	minHistoryBars: z.number(),
	maxQualificationBars: z.number(),
	maxReplayBars: z.number(),
	folds: z.number(),
	minTrades: z.number(),
	minProfitFactor: z.number(),
	minProfitableFoldShare: z.number(),
	maxDrawdownPercent: z.number(),
	acceptedLuckyPasses: z.number(),
	requalifyAfterBars: z.number(),
	liveWindow: z.number(),
	liveMinTrades: z.number(),
	suspendBelowProfitFactor: z.number(),
	resumeAboveProfitFactor: z.number(),
})
export type SignalSettings = z.infer<typeof settingsSchema>

export type NewModel = {
	entryId: string
	name: string
	params: ModelParams
	resolutions: string[]
	enabled: boolean
	fundamentals: FundamentalPolicy
}

export type ModelPatch = Partial<Omit<NewModel, 'entryId'>>

const empty = z.undefined()

export const signalsApi = {
	signals: () =>
		http.get('/v1/signals', { schema: z.array(signalSchema), query: { limit: SIGNAL_LIMIT } }),
	history: (kind: SignalKind, before?: string) =>
		http.get('/v1/signals', {
			schema: z.array(signalSchema),
			query: { kind, state: 'closed', limit: HISTORY_PAGE, ...(before ? { before } : {}) },
		}),
	record: (kind: SignalKind) =>
		http.get('/v1/signals/record', { schema: recordSchema, query: { kind } }),
	detail: (id: string) => http.get(`/v1/signals/${id}/detail`, { schema: detailSchema }),
	track: (id: string) => http.get(`/v1/signals/tracks/${id}`, { schema: trackSchema }),
	tracks: () => http.get('/v1/signals/tracks', { schema: z.array(trackSchema) }),
	models: () => http.get('/v1/signals/models', { schema: z.array(modelSchema) }),
	strategies: () => http.get('/v1/signals/strategies', { schema: z.array(strategySchema) }),
	createModel: (body: NewModel) => http.post('/v1/signals/models', { schema: modelSchema, body }),
	updateModel: (id: string, body: ModelPatch) =>
		http.patch(`/v1/signals/models/${id}`, { schema: modelSchema, body }),
	deleteModel: (id: string) => http.delete(`/v1/signals/models/${id}`, { schema: empty }),
	settings: () => http.get('/v1/signals/settings', { schema: settingsSchema }),
	saveSettings: (body: Partial<SignalSettings>) =>
		http.put('/v1/signals/settings', { schema: settingsSchema, body }),
}
