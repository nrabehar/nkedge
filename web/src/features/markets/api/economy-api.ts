import { z } from 'zod'

import { http } from '$api/http-client'

import { reactionSchema } from './schemas'

const releaseSchema = z.object({
	id: z.string(),
	title: z.string(),
	subject: z.string(),
	importance: z.number(),
	scheduledAt: z.string(),
	period: z.string().nullable(),
	unit: z.string().nullable(),
	actual: z.number().nullable(),
	expected: z.number().nullable(),
	previous: z.number().nullable(),
	surprise: z.enum(['above', 'below', 'equal']).nullable(),
})
export type Release = z.infer<typeof releaseSchema>

const entrySchema = releaseSchema.extend({
	others: z.array(releaseSchema),
	markets: z.array(z.object({ id: z.string(), symbol: z.string() })),
	strongest: z.object({ symbol: z.string(), ratio: z.number(), cases: z.number() }).nullable(),
})
export type CalendarEntry = z.infer<typeof entrySchema>

const moveSchema = z.object({
	at: z.number(),
	actual: z.number().nullable(),
	expected: z.number().nullable(),
	move: z.number(),
	range: z.number(),
})

const detailSchema = z.object({
	release: releaseSchema,
	others: z.array(releaseSchema),
	minutes: z.number(),
	minCases: z.number(),
	effects: z.array(
		z.object({
			instrumentId: z.string(),
			symbol: z.string(),
			name: z.string(),
			type: z.string(),
			stats: reactionSchema.nullable(),
			last: z.array(moveSchema),
		}),
	),
	history: z.array(releaseSchema),
})
export type ReleaseDetail = z.infer<typeof detailSchema>
export type ReleaseEffect = ReleaseDetail['effects'][number]

const newsSchema = z.object({
	id: z.string(),
	subject: z.string(),
	title: z.string(),
	url: z.string(),
	kind: z.string(),
	publishedAt: z.string(),
	source: z.string(),
	tone: z.object({ score: z.number(), method: z.string() }).nullable(),
})
export type NewsItem = z.infer<typeof newsSchema>

export type CalendarFilter = {
	from: string
	to: string
	minImportance: number
	subjects?: string | undefined
}

export type NewsFilter = { subjects?: string | undefined; before?: string | undefined }

export const NEWS_PAGE = 25

export const economyApi = {
	calendar: (query: CalendarFilter) =>
		http.get('/v1/economy/calendar', { schema: z.array(entrySchema), query }),
	release: (id: string) => http.get(`/v1/economy/releases/${id}`, { schema: detailSchema }),
	news: (query: NewsFilter) =>
		http.get('/v1/economy/news', {
			schema: z.array(newsSchema),
			query: { limit: NEWS_PAGE, ...query },
		}),
}
