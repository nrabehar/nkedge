import { useEffect, useState } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

const FLUSH_MS = 1000
const MAX_MARKETS = 40

const quoteSchema = z.object({
	instrument: z.string(),
	bid: z.number(),
	ask: z.number(),
})

export type LivePrices = {
	prices: ReadonlyMap<string, number>
	state: 'idle' | 'live' | 'reconnecting'
}

export const useLivePrices = (ids: readonly string[]): LivePrices => {
	const [prices, setPrices] = useState<ReadonlyMap<string, number>>(() => new Map())
	const [state, setState] = useState<LivePrices['state']>('idle')
	const key = ids.toSorted().slice(0, MAX_MARKETS).join(',')

	useEffect(() => {
		if (key === '') return undefined
		const source = new EventSource(buildUrl('/v1/stream/quotes', { instruments: key }), {
			withCredentials: true,
		})
		const waiting = new Map<string, number>()
		const timer = window.setInterval(() => {
			if (waiting.size === 0) return
			const fresh = new Map(waiting)
			waiting.clear()
			setPrices((current) => new Map([...current, ...fresh]))
		}, FLUSH_MS)
		source.addEventListener('open', () => setState('live'))
		source.addEventListener('error', () => setState('reconnecting'))
		source.addEventListener('quote', (event) => {
			const quote = quoteSchema.safeParse(JSON.parse(String(event.data))).data
			if (quote) waiting.set(quote.instrument, (quote.bid + quote.ask) / 2)
		})
		return () => {
			window.clearInterval(timer)
			source.close()
		}
	}, [key])

	return { prices, state }
}
