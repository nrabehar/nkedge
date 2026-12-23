import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

import { marketClock } from '../engine/market-clock'
import type { LiveTick } from '../engine/live-tick'
import type { FeedState } from './use-live-bars'

const FLUSH_MS = 1000

const quoteSchema = z.object({
	instrument: z.string(),
	time: z.number(),
	bid: z.number(),
	ask: z.number(),
})

export type QuoteDelivery = 'latest' | 'every'

export const useLiveQuotes = (
	instruments: readonly string[],
	onTick: (instrument: string, tick: LiveTick) => void,
	delivery: QuoteDelivery = 'latest',
): FeedState => {
	const handler = useRef(onTick)
	const [feed, setFeed] = useState<{ key: string; state: FeedState }>({ key: '', state: 'idle' })
	useEffect(() => {
		handler.current = onTick
	}, [onTick])
	const key = [...new Set(instruments)].toSorted().join(',')
	const streamKey = `${key}|${delivery}`

	useEffect(() => {
		if (key === '') return undefined
		const source = new EventSource(buildUrl('/v1/stream/quotes', { instruments: key }), {
			withCredentials: true,
		})
		const pending = new Map<string, LiveTick[]>()
		const timer = window.setInterval(() => {
			for (const [instrument, ticks] of pending) {
				const last = ticks.at(-1)
				if (delivery === 'every') {
					for (const tick of ticks) handler.current(instrument, { ...tick, count: 1 })
				} else if (last) {
					handler.current(instrument, { ...last, count: ticks.length })
				}
			}
			pending.clear()
		}, FLUSH_MS)
		let opened = false
		source.addEventListener('open', () => {
			opened = true
			setFeed({ key: streamKey, state: 'live' })
		})
		source.addEventListener('error', () => {
			setFeed({ key: streamKey, state: opened ? 'reconnecting' : 'connecting' })
		})
		source.addEventListener('quote', (event) => {
			const parsed = quoteSchema.safeParse(JSON.parse(String(event.data)))
			if (!parsed.success) return
			marketClock.observe(parsed.data.time)
			const { instrument, ...tick } = parsed.data
			pending.set(instrument, [...(pending.get(instrument) ?? []), tick])
		})
		return () => {
			window.clearInterval(timer)
			source.close()
		}
	}, [key, delivery, streamKey])

	if (key === '') return 'idle'
	return feed.key === streamKey ? feed.state : 'connecting'
}
