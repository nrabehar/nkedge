import { z } from 'zod'

import { http } from '@/shared/api/http-client'

const feedSchema = z.object({
	rows: z.array(z.object({ time: z.number(), values: z.record(z.string(), z.number()) })),
})

export const fetchFeed = async (url: string) =>
	(await http.get('/v1/feed', { schema: feedSchema, query: { url } })).rows

export const fetchFundamentals = async (dataset: string, symbol: string) =>
	(await http.get('/v1/fundamentals', { schema: feedSchema, query: { dataset, symbol } })).rows
