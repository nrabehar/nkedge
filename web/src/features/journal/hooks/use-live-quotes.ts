import { useEffect, useState } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

import type { LiveQuote, LiveQuotes } from '../engine/position-live'

const quoteSchema = z.object({
	instrument: z.string(),
	time: z.number(),
	bid: z.number(),
	ask: z.number(),
})

const PAINT_MS = 500
const NONE: LiveQuotes = new Map()

const parse = (data: unknown) => {
	try {
		return quoteSchema.safeParse(JSON.parse(String(data)))
	} catch {
		return undefined
	}
}

export const useLiveQuotes = (instrumentIds: readonly string[]): LiveQuotes => {
	const key = [...new Set(instrumentIds)].toSorted().join(',')
	const [quotes, setQuotes] = useState<LiveQuotes>(NONE)

	useEffect(() => {
		if (key === '') return undefined
		const waiting = new Map<string, LiveQuote>()
		const source = new EventSource(buildUrl('/v1/stream/quotes', { instruments: key }), {
			withCredentials: true,
		})
		source.addEventListener('quote', (event) => {
			const parsed = parse(event.data)
			if (!parsed?.success) return
			const { instrument, time, bid, ask } = parsed.data
			waiting.set(instrument, { bid, ask, at: time })
		})
		const timer = window.setInterval(() => {
			if (waiting.size === 0) return
			const fresh = new Map(waiting)
			waiting.clear()
			setQuotes((known) => new Map([...known, ...fresh]))
		}, PAINT_MS)
		return () => {
			window.clearInterval(timer)
			source.close()
		}
	}, [key])

	return quotes
}
