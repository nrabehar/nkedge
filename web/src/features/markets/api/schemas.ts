import { z } from 'zod'

export const PERIODS = ['hour', 'day', 'week', 'month', 'quarter', 'year'] as const
export type Period = (typeof PERIODS)[number]

export const RANGE_PERIODS = ['day', 'week', 'month', 'year'] as const
export type RangePeriod = (typeof RANGE_PERIODS)[number]

const leanSchema = z.enum(['up', 'down', 'flat'])
export type Lean = z.infer<typeof leanSchema>

const levelSchema = z.object({ price: z.number(), touches: z.number() })
const rangeSchema = z.object({ high: z.number(), low: z.number(), place: z.number() })
const averageSchema = z.object({ value: z.number(), distance: z.number() }).nullable()

const metricsSchema = z.object({
	price: z.number(),
	asOf: z.number(),
	changes: z.record(z.enum(PERIODS), z.number().nullable()),
	ranges: z.record(z.enum(RANGE_PERIODS), rangeSchema.nullable()),
	averages: z.object({ '20': averageSchema, '50': averageSchema, '200': averageSchema }),
	volatility: z
		.object({
			hourly: z.number(),
			usual: z.number(),
			ratio: z.number(),
			rank: z.number(),
			days: z.number(),
		})
		.nullable(),
	speed: z.number().nullable(),
	streak: z.number(),
	breakout: z.enum(['up', 'down']).nullable(),
})
export type Metrics = z.infer<typeof metricsSchema>

const movementSchema = z.enum(['calm', 'quiet', 'usual', 'busy', 'lively'])
export type Movement = z.infer<typeof movementSchema>

const marketSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	clock: z.object({
		state: z.enum(['open', 'closed', 'late']),
		opensAt: z.string().nullable(),
	}),
	movement: movementSchema.nullable(),
	advice: z
		.object({
			verdict: z.enum(['up', 'down', 'neutral', 'wait']),
			strong: z.boolean(),
			proven: z.boolean(),
			reason: z.enum(['news', 'economy_against']).nullable(),
			score: z.number(),
			support: levelSchema.nullable(),
			resistance: levelSchema.nullable(),
			frames: z.array(z.object({ resolution: z.string(), lean: leanSchema })),
			economy: z.object({ lean: leanSchema, proven: z.boolean() }).nullable(),
		})
		.nullable(),
	news: z
		.object({
			next: z
				.object({
					id: z.string(),
					title: z.string(),
					subject: z.string(),
					importance: z.number(),
					scheduledAt: z.string(),
				})
				.nullable(),
		})
		.nullable(),
})
export type MarketFacts = z.infer<typeof marketSchema> & { metrics: Metrics | null }

export const boardSchema = z.object({
	computedAt: z.string().nullable(),
	refreshSeconds: z.number(),
	markets: z.array(
		marketSchema.extend({
			metrics: metricsSchema.extend({ spark: z.array(z.number()) }).nullable(),
		}),
	),
})
export type Board = z.infer<typeof boardSchema>
export type MarketRow = Board['markets'][number]

const side = z.enum(['up', 'down'])

export const conditionSchema = z.discriminatedUnion('kind', [
	z.object({
		kind: z.literal('change'),
		period: z.enum(PERIODS),
		side,
		percent: z.number().min(0).max(1000),
	}),
	z.object({
		kind: z.literal('average'),
		days: z.union([z.literal(20), z.literal(50), z.literal(200)]),
		side: z.enum(['above', 'below']),
	}),
	z.object({ kind: z.literal('volatility'), level: z.enum(['calm', 'lively']) }),
	z.object({
		kind: z.literal('extreme'),
		period: z.enum(RANGE_PERIODS),
		edge: z.enum(['high', 'low']),
	}),
	z.object({ kind: z.literal('breakout'), side }),
	z.object({ kind: z.literal('trend'), resolution: z.string(), side: leanSchema }),
	z.object({ kind: z.literal('agreement'), side }),
	z.object({ kind: z.literal('advice'), side, proven: z.boolean() }),
	z.object({ kind: z.literal('economy'), side }),
	z.object({
		kind: z.literal('release'),
		hours: z.number().int().min(1).max(168),
		due: z.boolean(),
	}),
	z.object({ kind: z.literal('stretched'), side }),
	z.object({ kind: z.literal('streak'), side, days: z.number().int().min(2).max(30) }),
	z.object({
		kind: z.literal('level'),
		edge: z.enum(['floor', 'ceiling']),
		percent: z.number().min(0.01).max(20),
	}),
	z.object({ kind: z.literal('open') }),
	z.object({ kind: z.literal('type'), types: z.array(z.string()).min(1).max(30) }),
])
export type Condition = z.infer<typeof conditionSchema>
export type ConditionKind = Condition['kind']

export const SORTS = ['name', 'change', 'volatility', 'release'] as const
export type Sort = (typeof SORTS)[number]
export const LAYOUTS = ['list', 'tiles'] as const

export const viewQuerySchema = z.object({
	match: z.enum(['all', 'any']),
	conditions: z.array(conditionSchema),
	period: z.enum(PERIODS),
	sort: z.enum(SORTS),
	descending: z.boolean(),
	layout: z.enum(LAYOUTS),
})
export type ViewQuery = z.infer<typeof viewQuerySchema>
export type ScanQuery = Pick<ViewQuery, 'match' | 'conditions'>

export const savedViewSchema = z.object({
	id: z.string(),
	name: z.string(),
	query: viewQuerySchema,
})
export const viewSchema = savedViewSchema.extend({
	name: z.string().nullable(),
	count: z.number(),
})
export type View = z.infer<typeof viewSchema>

export const scanResultSchema = z.object({
	matches: z.array(z.string()),
	unknown: z.array(z.string()),
})

export const reactionSchema = z.object({
	cases: z.number(),
	range: z.number(),
	usual: z.number(),
	ratio: z.number(),
	above: z.object({ cases: z.number(), rose: z.number() }),
	below: z.object({ cases: z.number(), rose: z.number() }),
})

const linkSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	value: z.number(),
	days: z.number(),
})
export type MarketLink = z.infer<typeof linkSchema>

const profileSchema = z.object({
	openHours: z.array(z.number()),
	dayRange: z.number().nullable(),
	hours: z.array(z.object({ hour: z.number(), cases: z.number(), range: z.number().nullable() })),
	hoursFrom: z.number().nullable(),
	weekdays: z.array(
		z.object({
			day: z.number(),
			cases: z.number(),
			up: z.number(),
			range: z.number(),
			clear: z.boolean(),
		}),
	),
	months: z.array(
		z.object({
			month: z.number(),
			years: z.number(),
			up: z.number(),
			typical: z.number(),
			best: z.number(),
			worst: z.number(),
			clear: z.boolean(),
		}),
	),
	monthsFrom: z.number().nullable(),
})
export type Profile = z.infer<typeof profileSchema>

export const detailSchema = z.object({
	market: marketSchema.extend({
		metrics: metricsSchema
			.extend({ sparks: z.record(z.enum(PERIODS), z.array(z.number())) })
			.nullable(),
	}),
	pair: z.object({ base: z.string(), quote: z.string() }).nullable(),
	profile: profileSchema.nullable(),
	links: z.array(linkSchema),
	linkDays: z.number(),
	topReleases: z
		.array(reactionSchema.extend({ title: z.string(), subject: z.string() }))
		.nullable(),
	reactionMinutes: z.number(),
})
export type MarketDetail = z.infer<typeof detailSchema>

const strengthSchema = z.array(
	z.object({ currency: z.string(), value: z.number(), pairs: z.number() }),
)

export const comparisonSchema = z.object({
	markets: z.array(
		z.object({ id: z.string(), symbol: z.string(), name: z.string(), type: z.string() }),
	),
	pairs: z.array(z.object({ a: z.string(), b: z.string(), value: z.number(), days: z.number() })),
	linkDays: z.number(),
	strength: z.object({
		periods: z.record(z.enum(PERIODS), strengthSchema),
		currencies: z.number(),
		needed: z.number(),
	}),
})
export type Comparison = z.infer<typeof comparisonSchema>

export const SETTING_KEYS = [
	'refreshSeconds',
	'lateMinutes',
	'profileHours',
	'usualDays',
	'calmPercent',
	'livelyPercent',
	'nearPercent',
	'hoursDays',
	'correlationDays',
	'minStrengthCurrencies',
	'reactionDays',
	'reactionMinutes',
	'reactionMinCases',
	'releaseImportance',
] as const
export type SettingKey = (typeof SETTING_KEYS)[number]
export const settingsSchema = z.record(z.enum(SETTING_KEYS), z.number())
export type ScannerSettings = z.infer<typeof settingsSchema>
