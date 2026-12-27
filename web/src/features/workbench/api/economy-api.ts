import { z } from 'zod'

import { http } from '$api/http-client'

const newsSchema = z.object({
	id: z.string(),
	title: z.string(),
	subject: z.string(),
	importance: z.number(),
	scheduledAt: z.string(),
	unit: z.string().nullable(),
	actual: z.number().nullable(),
	forecast: z.number().nullable(),
	previous: z.number().nullable(),
})

const pairSchema = z.object({ pair: z.object({ base: z.string(), quote: z.string() }) })

export const fetchSubjects = async (instrumentId: string): Promise<string[]> => {
	const found = await http.get(`/v1/macro/bias/instruments/${instrumentId}`, {
		schema: pairSchema,
	})
	return [...new Set([found.pair.base, found.pair.quote])]
}

type NewsRequest = { subjects: string; from: string; to: string; minImportance: number }

const MAX_NEWS = 2000

export const fetchNews = (request: NewsRequest) =>
	http.get('/v1/macro/events', {
		schema: z.array(newsSchema),
		query: { ...request, limit: MAX_NEWS, order: 'desc' },
	})
