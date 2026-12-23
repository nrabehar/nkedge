import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'
import { marketClock } from '../engine/market-clock'

const barSchema = z.object({
	time: z.number(),
	open: z.number(),
	high: z.number(),
	low: z.number(),
	close: z.number(),
	volume: z.number(),
})

const clockSchema = z.object({ at: z.number() })

export type LiveBarsSource = {
	instrument: string | undefined
	step: number
	offset: number | undefined
	price: PriceSide
}

export const FEED_STATES = ['idle', 'connecting', 'live', 'reconnecting'] as const
export type FeedState = (typeof FEED_STATES)[number]

export const useLiveBars = (
	{ instrument, step, offset, price }: LiveBarsSource,
	onBar: (bar: Bar) => void,
	onReconnect: () => void,
): FeedState => {
	const handlers = useRef({ onBar, onReconnect })
	const [feed, setFeed] = useState<{ key: string; state: FeedState }>({ key: '', state: 'idle' })
	const key = instrument && offset !== undefined ? `${instrument}:${step}:${price}` : ''
	useEffect(() => {
		handlers.current = { onBar, onReconnect }
	}, [onBar, onReconnect])

	useEffect(() => {
		if (!instrument || offset === undefined) return undefined
		const streamKey = `${instrument}:${step}:${price}`
		const source = new EventSource(
			buildUrl('/v1/stream/bars', { instrument, step, offset, price }),
			{ withCredentials: true },
		)
		let opened = false
		source.addEventListener('open', () => {
			if (opened) handlers.current.onReconnect()
			opened = true
			setFeed({ key: streamKey, state: 'live' })
		})
		source.addEventListener('error', () => {
			setFeed({ key: streamKey, state: opened ? 'reconnecting' : 'connecting' })
		})
		source.addEventListener('bar', (event) => {
			const parsed = barSchema.safeParse(JSON.parse(String(event.data)))
			if (!parsed.success) return
			handlers.current.onBar({ ...parsed.data, time: Math.floor(parsed.data.time / 1000) })
		})
		source.addEventListener('clock', (event) => {
			const parsed = clockSchema.safeParse(JSON.parse(String(event.data)))
			if (parsed.success) marketClock.observe(parsed.data.at)
		})
		return () => source.close()
	}, [instrument, step, offset, price])

	if (key === '') return 'idle'
	return feed.key === key ? feed.state : 'connecting'
}
