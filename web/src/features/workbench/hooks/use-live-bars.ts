import { useEffect, useRef } from 'react'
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

export const useLiveBars = (
	{ instrument, step, offset, price }: LiveBarsSource,
	onBar: (bar: Bar) => void,
	onReconnect: () => void,
) => {
	const handlers = useRef({ onBar, onReconnect })
	useEffect(() => {
		handlers.current = { onBar, onReconnect }
	}, [onBar, onReconnect])

	useEffect(() => {
		if (!instrument || offset === undefined) return undefined
		const source = new EventSource(
			buildUrl('/v1/stream/bars', { instrument, step, offset, price }),
		)
		let opened = false
		source.addEventListener('open', () => {
			if (opened) handlers.current.onReconnect()
			opened = true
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
}
