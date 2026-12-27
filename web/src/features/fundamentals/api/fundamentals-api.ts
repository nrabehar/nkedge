import { z } from 'zod'

import { http } from '$api/http-client'

export const FACTORS = [
	'surprise',
	'rates',
	'expectations',
	'risk',
	'geo',
	'positioning',
	'funding',
	'anticipation',
	'tone',
] as const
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
	startedAt: z.string().nullable(),
})

export const SOURCE_STATUSES = ['paused', 'running', 'queued', 'failing', 'healthy'] as const
export type SourceStatus = (typeof SOURCE_STATUSES)[number]

const storedRowsSchema = z.object({
	events: z.number(),
	observations: z.number(),
	documents: z.number(),
})
export type StoredRows = z.infer<typeof storedRowsSchema>

const sourceSchema = z.object({
	id: z.string(),
	name: z.string(),
	connector: z.string(),
	kind: z.string().nullable(),
	config: z.record(z.string(), z.string()),
	enabled: z.boolean(),
	pollSeconds: z.number().nullable(),
	seriesCount: z.number(),
	health: healthSchema.nullable(),
	status: z.enum(SOURCE_STATUSES),
	stored: storedRowsSchema,
	createdAt: z.string(),
	updatedAt: z.string(),
})
export type MacroSource = z.infer<typeof sourceSchema>
export type SourcePatch = Partial<Pick<MacroSource, 'name' | 'config' | 'enabled' | 'pollSeconds'>>

const connectorSchema = z.object({
	type: z.string(),
	label: z.string(),
	kind: z.enum(['calendar', 'series', 'documents']),
	site: z.string(),
	pollSeconds: z.number(),
	fields: z.array(
		z.object({
			key: z.string(),
			label: z.string(),
			secret: z.boolean(),
			required: z.boolean(),
			default: z.string().optional(),
		}),
	),
})
export type MacroConnector = z.infer<typeof connectorSchema>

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
				folds: z.number(),
				minPositiveFolds: z.number(),
			})
			.loose(),
		blackout: z.object({
			minImportance: z.number(),
			beforeMinutes: z.number(),
			afterMinutes: z.number(),
		}),
		tone: z
			.object({
				useAi: z.boolean(),
				preferAi: z.boolean(),
				instructions: z.string(),
				hawkish: z.array(z.string()),
				dovish: z.array(z.string()),
			})
			.loose(),
	})
	.loose()
export type BiasSettings = z.infer<typeof biasSettingsSchema>

const latestSchema = z.object({
	period: z.string(),
	value: z.number(),
	firstValue: z.number(),
	availableAt: z.string(),
	revisedAt: z.string().nullable(),
})

const seriesSchema = z.object({
	id: z.string(),
	sourceId: z.string(),
	ref: z.string(),
	name: z.string(),
	subject: z.string(),
	kind: z.string(),
	unit: z.string(),
	enabled: z.boolean(),
	latest: latestSchema.nullable(),
})
export type MacroSeries = z.infer<typeof seriesSchema>

export const SERIES_KINDS = [
	'policy_rate',
	'short_rate',
	'yield',
	'volatility',
	'credit_spread',
	'positioning',
	'policy_expectation',
	'uncertainty',
	'liquidity',
	'funding',
	'nowcast',
	'other',
] as const
export type SeriesBody = Pick<MacroSeries, 'ref' | 'name' | 'subject' | 'kind' | 'unit'>

const documentSchema = z.object({
	id: z.string(),
	subject: z.string(),
	title: z.string(),
	url: z.string(),
	kind: z.string(),
	publishedAt: z.string(),
	summary: z.string().nullable(),
	source: z.string(),
})

const documentDetailSchema = documentSchema.extend({
	seenAt: z.string(),
	body: z.string().nullable(),
	bodyTruncated: z.boolean(),
	bodyError: z.string().nullable(),
	tones: z.array(
		z.object({
			method: z.string(),
			score: z.number(),
			confidence: z.number(),
			model: z.string().nullable(),
			computedAt: z.string(),
		}),
	),
})
export type DocumentDetail = z.infer<typeof documentDetailSchema>

const macroSettingsSchema = z.object({
	eventsRetentionDays: z.number().nullable(),
	observationsRetentionDays: z.number().nullable(),
	documentsRetentionDays: z.number().nullable(),
	documentBodyDays: z.number(),
	aiCallsRetentionDays: z.number(),
	lookbackDays: z.number(),
	lookaheadDays: z.number(),
	burstImportance: z.number(),
	burstBeforeSeconds: z.number(),
	burstAfterSeconds: z.number(),
	burstEverySeconds: z.number(),
	seriesOverlapDays: z.number(),
	maxBackoffMinutes: z.number(),
	backfillChunksPerRun: z.number(),
	backfillPauseSeconds: z.number(),
})
export type MacroSettings = z.infer<typeof macroSettingsSchema>
export type RetentionPatch = Partial<
	Pick<
		MacroSettings,
		| 'eventsRetentionDays'
		| 'observationsRetentionDays'
		| 'documentsRetentionDays'
		| 'documentBodyDays'
		| 'aiCallsRetentionDays'
	>
>

export const STORED_TABLES = [
	'events',
	'observations',
	'documents',
	'documentTones',
	'biasSnapshots',
	'aiCalls',
] as const
export type StoredTable = (typeof STORED_TABLES)[number]

const tableSchema = z.object({
	table: z.enum(STORED_TABLES),
	rows: z.number(),
	bytes: z.number(),
	oldest: z.string().nullable(),
	newest: z.string().nullable(),
})
export type TableStorage = z.infer<typeof tableSchema>

const pruneSchema = z.object({
	events: z.number(),
	observations: z.number(),
	documents: z.number(),
	documentBodies: z.number(),
	aiCalls: z.number(),
})
export type PruneResult = z.infer<typeof pruneSchema>

export type EventsFilter = {
	from: string
	to: string
	sourceId?: string | undefined
	subjects?: string | undefined
	search?: string | undefined
	minImportance?: number | undefined
	limit?: number | undefined
	order?: 'asc' | 'desc' | undefined
}

export type DocumentsFilter = {
	sourceId?: string | undefined
	subjects?: string | undefined
	search?: string | undefined
}

const empty = z.undefined()

export const fundamentalsApi = {
	board: () => http.get('/v1/macro/bias', { schema: boardSchema }),
	instrument: (id: string) =>
		http.get(`/v1/macro/bias/instruments/${id}`, { schema: instrumentBiasSchema }),
	events: (filter: EventsFilter) =>
		http.get('/v1/macro/events', {
			schema: z.array(eventSchema),
			query: { limit: 500, ...filter },
		}),
	series: (sourceId: string | undefined) =>
		http.get('/v1/macro/series', { schema: z.array(seriesSchema), query: { sourceId } }),
	observations: (seriesId: string) =>
		http.get(`/v1/macro/series/${seriesId}/observations`, {
			schema: z.array(latestSchema),
			query: { limit: 500 },
		}),
	documents: (filter: DocumentsFilter) =>
		http.get('/v1/macro/documents', {
			schema: z.array(documentSchema),
			query: { limit: 100, ...filter },
		}),
	document: (id: string) =>
		http.get(`/v1/macro/documents/${id}`, { schema: documentDetailSchema }),
	macroSettings: () => http.get('/v1/macro/admin/settings', { schema: macroSettingsSchema }),
	saveMacroSettings: (body: Partial<MacroSettings>) =>
		http.put('/v1/macro/admin/settings', { schema: macroSettingsSchema, body }),
	storage: () => http.get('/v1/macro/admin/storage', { schema: z.array(tableSchema) }),
	prune: () => http.post('/v1/macro/admin/storage/prune', { schema: pruneSchema }),
	sources: () => http.get('/v1/macro/admin/sources', { schema: z.array(sourceSchema) }),
	updateSource: (id: string, body: SourcePatch) =>
		http.patch(`/v1/macro/admin/sources/${id}`, { schema: sourceSchema, body }),
	secrets: () =>
		http.get('/v1/admin/secrets', { schema: z.array(z.object({ name: z.string() })) }),
	connectors: () => http.get('/v1/macro/admin/connectors', { schema: z.array(connectorSchema) }),
	createSource: (body: { connector: string; name: string; config: Record<string, string> }) =>
		http.post('/v1/macro/admin/sources', { schema: sourceSchema, body }),
	removeSource: (id: string) => http.delete(`/v1/macro/admin/sources/${id}`, { schema: empty }),
	addSeries: (sourceId: string, body: SeriesBody) =>
		http.post(`/v1/macro/admin/sources/${sourceId}/series`, {
			schema: z.object({ id: z.string() }),
			body,
		}),
	updateSeries: (id: string, body: Partial<Omit<SeriesBody, 'ref'> & { enabled: boolean }>) =>
		http.patch(`/v1/macro/admin/series/${id}`, { schema: empty, body }),
	removeSeries: (id: string) => http.delete(`/v1/macro/admin/series/${id}`, { schema: empty }),
	runSource: (id: string) => http.post(`/v1/macro/admin/sources/${id}/run`, { schema: empty }),
	validations: () =>
		http.get('/v1/macro/admin/bias/validations', { schema: z.array(validationSchema) }),
	biasSettings: () => http.get('/v1/macro/admin/bias/settings', { schema: biasSettingsSchema }),
	saveBiasSettings: (body: Partial<BiasSettings>) =>
		http.put('/v1/macro/admin/bias/settings', { schema: biasSettingsSchema, body }),
}
