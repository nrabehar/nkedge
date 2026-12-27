import { z } from 'zod'

import { http } from '$api/http-client'

const marketSchema = z.object({
	id: z.string(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	logo: z.string().optional(),
})
export type Market = z.infer<typeof marketSchema>

const candlesSchema = z.object({ candles: z.array(z.object({ close: z.number() })) })

const limitsSchema = z.object({ instruments: z.object({ max: z.number().int().positive() }) })

export const marketApi = {
	markets: async () => {
		const { instruments } = await http.get('/v1/limits', { schema: limitsSchema })
		return http.get('/v1/instruments', {
			schema: z.array(marketSchema),
			query: { limit: instruments.max },
		})
	},
	lastPrice: async (instrument: string): Promise<number | undefined> => {
		const { candles } = await http.get('/v1/candles', {
			schema: candlesSchema,
			query: { instrument, resolution: 'M5', price: 'bid', limit: 1 },
		})
		return candles.at(-1)?.close
	},
}
