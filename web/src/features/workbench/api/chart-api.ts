import { z } from 'zod'

import { http } from '$api/http-client'

import type { Bar } from '../engine/bar'
import { aggregateBars } from '../engine/aggregate'
import { infoOf } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'

export const PRICE_SIDES = ['bid', 'ask', 'mid'] as const
export type PriceSide = (typeof PRICE_SIDES)[number]

export const instrumentSchema = z.object({
	id: z.uuid(),
	symbol: z.string(),
	name: z.string(),
	type: z.string(),
	source: z.string(),
	provider: z.string().optional(),
	logo: z.string().optional(),
})

export type Instrument = z.infer<typeof instrumentSchema>

const detailsSchema = z.object({
	currency: z.string().optional(),
	status: z.enum(['open', 'closed', 'unknown']),
	timezone: z.string().optional(),
	sessions: z.array(z.object({ day: z.string(), ranges: z.array(z.string()) })),
})

export type InstrumentDetails = z.infer<typeof detailsSchema>

export const fetchInstrumentDetails = (id: string) =>
	http.get(`/v1/instruments/${id}/details`, { schema: detailsSchema })

const candleSchema = z.object({
	time: z.number(),
	open: z.number(),
	high: z.number(),
	low: z.number(),
	close: z.number(),
	volume: z.number(),
})

const candleSeriesSchema = z.object({
	instrument: z.string(),
	resolution: z.string(),
	price: z.enum(PRICE_SIDES),
	candles: z.array(candleSchema),
})

export type CandleRequest = {
	instrument: string
	resolution: ResolutionCode
	price: PriceSide
	from?: number
	to?: number
	limit?: number
}

const toBar = (candle: z.infer<typeof candleSchema>): Bar => ({
	...candle,
	time: Math.floor(candle.time / 1000),
})

const iso = (seconds: number | undefined) =>
	seconds === undefined ? undefined : new Date(seconds * 1000).toISOString()

export const fetchInstruments = (query: string, limit = 200) =>
	http.get('/v1/instruments', {
		schema: z.array(instrumentSchema),
		query: { q: query.trim() || undefined, limit },
	})

export const fetchInstrument = (id: string) =>
	http.get(`/v1/instruments/${id}`, { schema: instrumentSchema })

const MONTH_DAYS = 31

const fetchSource = async ({
	instrument,
	resolution,
	price,
	from,
	to,
	limit,
}: CandleRequest): Promise<Bar[]> => {
	const series = await http.get('/v1/candles', {
		schema: candleSeriesSchema,
		query: { instrument, resolution, price, from: iso(from), to: iso(to), limit },
	})
	return series.candles.map(toBar)
}

const MONTHLY_BARS: Partial<Record<ResolutionCode, number>> = {
	MN1: MONTH_DAYS,
	MN3: MONTH_DAYS * 3,
}

export const fetchBars = async (request: CandleRequest): Promise<Bar[]> => {
	const source = infoOf(request.resolution)?.source
	if (!source) return fetchSource(request)
	const perBucket = MONTHLY_BARS[request.resolution] ?? source.factor
	const limit =
		request.limit === undefined ? undefined : Math.min(request.limit * perBucket, 20_000)
	const bars = await fetchSource({ ...request, resolution: source.code, limit })
	return aggregateBars(bars, request.resolution)
}
