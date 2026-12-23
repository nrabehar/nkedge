import { z } from 'zod'

import { http } from '$api/http-client'

import type { Bar } from '../engine/bar'
import { aggregateBars } from '../engine/aggregate'
import { infoOf } from '../engine/resolutions'
import type { ResolutionCode } from '../engine/resolutions'
import { MARKET_CATEGORIES } from '../engine/instrument-category'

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
	category: z.enum(MARKET_CATEGORIES).optional(),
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
	end: z.number().optional(),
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

const toBar = ({ end, ...candle }: z.infer<typeof candleSchema>): Bar => ({
	...candle,
	time: candle.time / 1000,
	...(end === undefined ? {} : { end: end / 1000 }),
})

const iso = (seconds: number | undefined) =>
	seconds === undefined ? undefined : new Date(seconds * 1000).toISOString()

export const fetchInstruments = (query: string, limit: number) =>
	http.get('/v1/instruments', {
		schema: z.array(instrumentSchema),
		query: { q: query.trim() || undefined, limit },
	})

export const fetchInstrument = (id: string) =>
	http.get(`/v1/instruments/${id}`, { schema: instrumentSchema })

const boundSchema = z.object({ max: z.number().int().positive(), default: z.number().int() })

const limitsSchema = z.object({ candles: boundSchema, instruments: boundSchema })

export type ChartLimits = z.infer<typeof limitsSchema>

export const fetchLimits = () => http.get('/v1/limits', { schema: limitsSchema })

const nativeResolutionSchema = z.array(
	z.object({ code: z.string(), seconds: z.number().nullable() }),
)

export const fetchNativeResolutions = () =>
	http.get('/v1/resolutions', { schema: nativeResolutionSchema })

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

let limits: Promise<ChartLimits> | undefined

const candleCap = async (): Promise<number> => {
	limits ??= fetchLimits().catch((error: unknown) => {
		limits = undefined
		throw error
	})
	return (await limits).candles.max
}

export const fetchBars = async (request: CandleRequest): Promise<Bar[]> => {
	const source = infoOf(request.resolution)?.source
	if (!source) return fetchSource(request)
	const limit =
		request.limit === undefined
			? undefined
			: Math.min(Math.ceil(request.limit * source.factor), await candleCap())
	const bars = await fetchSource({ ...request, resolution: source.code, limit })
	return aggregateBars(bars, request.resolution)
}
