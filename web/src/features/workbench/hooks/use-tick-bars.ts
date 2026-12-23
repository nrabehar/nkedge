import { useEffect, useRef } from 'react'
import { z } from 'zod'

import { buildUrl } from '$api/http-client'

import type { PriceSide } from '../api/chart-api'
import type { Bar } from '../engine/bar'

const barSchema = z.object({
	time: z.number(),
	open: z.number(),
	high: z.number(),
	low: z.number(),
	close: z.number(),
	volume: z.number(),
})

const toBar = (bar: z.infer<typeof barSchema>): Bar => ({
	...bar,
	time: Math.floor(bar.time / 1000),
})

export type TickBarsSource = {
	instrument: string | undefined
	count: number | undefined
	price: PriceSide
}

export const useTickBars = (
	{ instrument, count, price }: TickBarsSource,
	onSnapshot: (bars: Bar[]) => void,
	onBar: (bar: Bar) => void,
) => {
	const handlers = useRef({ onSnapshot, onBar })
	useEffect(() => {
		handlers.current = { onSnapshot, onBar }
	}, [onSnapshot, onBar])

	useEffect(() => {
		if (!instrument || count === undefined) return undefined
		const source = new EventSource(buildUrl('/v1/stream/ticks', { instrument, count, price }), {
			withCredentials: true,
		})
		source.addEventListener('snapshot', (event) => {
			const parsed = z.array(barSchema).safeParse(JSON.parse(String(event.data)))
			if (parsed.success) handlers.current.onSnapshot(parsed.data.map(toBar))
		})
		source.addEventListener('bar', (event) => {
			const parsed = barSchema.safeParse(JSON.parse(String(event.data)))
			if (parsed.success) handlers.current.onBar(toBar(parsed.data))
		})
		return () => source.close()
	}, [instrument, count, price])
}
