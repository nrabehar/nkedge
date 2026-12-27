import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'

import { http } from '$api/http-client'

const MOST_MARKETS = 200
const FRESH_MS = 5 * 60_000

const marketsSchema = z.array(
	z.object({ id: z.uuid(), symbol: z.string(), name: z.string(), source: z.string() }),
)

export const marketsQuery = queryOptions({
	queryKey: ['search', 'markets'],
	queryFn: () =>
		http.get('/v1/instruments', { schema: marketsSchema, query: { limit: MOST_MARKETS } }),
	staleTime: FRESH_MS,
})
