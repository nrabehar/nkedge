import { z } from 'zod'

import { http } from '$api/http-client'

const levelSchema = z.object({ price: z.number(), touches: z.number() })

const frameSchema = z.object({
	resolution: z.string(),
	score: z.number(),
	trend: z.number(),
	momentum: z.number(),
	structure: z.number(),
	stretch: z.number(),
	rsi: z.number(),
	closedAt: z.coerce.date(),
})
export type FrameReading = z.infer<typeof frameSchema>

const proofSchema = z.object({
	cases: z.number(),
	hitRate: z.number(),
	averageMove: z.number(),
	tStat: z.number(),
	goodPeriods: z.number(),
	periods: z.number(),
	horizonMinutes: z.number(),
	from: z.number(),
	to: z.number(),
	passed: z.boolean(),
})
export type Proof = z.infer<typeof proofSchema>

export const FACTORS = [
	'surprise',
	'anticipation',
	'rates',
	'expectations',
	'tone',
	'risk',
	'geo',
	'positioning',
	'funding',
] as const
export type EconomyFactor = (typeof FACTORS)[number]

export const STYLES = ['trend', 'breakout', 'pullback', 'reversal', 'balanced'] as const
export const ECONOMY_GROUPS = ['news', 'rates', 'mood', 'crowd', 'banks', 'everything'] as const

const edgeSchema = z.object({
	status: z.enum(['found', 'failed_unseen', 'none', 'short_history']),
	computedAt: z.coerce.date(),
	trials: z.number(),
	rule: z
		.object({
			style: z.enum(STYLES).nullable(),
			economy: z.enum(ECONOMY_GROUPS).nullable(),
		})
		.nullable(),
	horizonMinutes: z.number().nullable(),
	search: proofSchema.nullable(),
	unseen: proofSchema.nullable(),
})

const analysisSchema = z.object({
	instrumentId: z.string(),
	symbol: z.string(),
	verdict: z.enum(['up', 'down', 'neutral', 'wait']),
	strong: z.boolean(),
	proven: z.boolean(),
	score: z.number(),
	reason: z.enum(['news', 'economy_against']).nullable(),
	price: z.number(),
	asOf: z.coerce.date(),
	frames: z.array(frameSchema),
	missing: z.array(z.string()),
	support: levelSchema.nullable(),
	resistance: levelSchema.nullable(),
	economy: z
		.object({
			alignment: z.enum(['aligned', 'against', 'neutral']),
			score: z.number(),
			proven: z.boolean(),
			factors: z.array(z.object({ factor: z.string(), value: z.number() })),
			drivers: z.array(
				z.object({ title: z.string(), factor: z.string(), value: z.number() }),
			),
		})
		.nullable(),
	news: z.object({ title: z.string(), until: z.coerce.date() }).nullable(),
	proof: proofSchema.nullable(),
	edge: edgeSchema.nullable(),
	adopted: z.boolean(),
})
export type Analysis = z.infer<typeof analysisSchema>

const settingsSchema = z.object({
	frames: z.array(z.object({ resolution: z.string(), weight: z.number() })),
	weights: z.object({
		trend: z.number(),
		momentum: z.number(),
		structure: z.number(),
		stretch: z.number(),
	}),
	minBias: z.number(),
	leanAt: z.number(),
	strongAt: z.number(),
	horizonBars: z.number(),
	testDays: z.number(),
	retestHours: z.number(),
	minCases: z.number(),
	minTStat: z.number(),
	periods: z.number(),
	minGoodPeriods: z.number(),
	search: z.object({
		enabled: z.boolean(),
		days: z.number(),
		unseenPercent: z.number(),
		everyHours: z.number(),
		minUnseenCases: z.number(),
	}),
})
export type AnalysisSettings = z.infer<typeof settingsSchema>

export const analysisApi = {
	market: (id: string) =>
		http.get(`/v1/analysis/instruments/${id}`, {
			schema: z.object({ analysis: analysisSchema.nullable() }),
		}),
	settings: () => http.get('/v1/analysis/settings', { schema: settingsSchema }),
	saveSettings: (body: Partial<AnalysisSettings>) =>
		http.patch('/v1/analysis/settings', { schema: settingsSchema, body }),
}
