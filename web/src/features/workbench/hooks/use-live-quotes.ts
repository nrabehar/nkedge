import { useEffect, useRef } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

import { marketClock } from '../engine/market-clock'
import type { LiveTick } from '../engine/live-tick'

const FLUSH_MS = 1000

const quoteSchema = z.object({
	instrument: z.string(),
	time: z.number(),
	bid: z.number(),
	ask: z.number(),
})

export const useLiveQuotes = (
	instruments: readonly string[],
	onTick: (instrument: string, tick: LiveTick) => void,
) => {
	const handler = useRef(onTick)
	useEffect(() => {
		handler.current = onTick
	}, [onTick])
	const key = [...new Set(instruments)].toSorted().join(',')

	useEffect(() => {
		if (key === '') return undefined
		const source = new EventSource(buildUrl('/v1/stream/quotes', { instruments: key }), {
			withCredentials: true,
		})
		const pending = new Map<string, LiveTick>()
		const counts = new Map<string, number>()
		const timer = window.setInterval(() => {
			for (const [instrument, tick] of pending) {
				handler.current(instrument, { ...tick, count: counts.get(instrument) ?? 0 })
			}
			pending.clear()
			counts.clear()
		}, FLUSH_MS)
		source.addEventListener('quote', (event) => {
			const parsed = quoteSchema.safeParse(JSON.parse(String(event.data)))
			if (!parsed.success) return
			marketClock.observe(parsed.data.time)
			const { instrument, ...tick } = parsed.data
			pending.set(instrument, tick)
			counts.set(instrument, (counts.get(instrument) ?? 0) + 1)
		})
		return () => {
			window.clearInterval(timer)
			source.close()
		}
	}, [key])
}
