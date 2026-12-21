import { useEffect, useState } from 'react'

import { marketClock } from '../engine/market-clock'
import { formatClock, zoneLabel } from '../engine/time-format'
import type { TimeFormat } from '../engine/time-format'

export type Clock = { time: string; zone: string }

const read = (format: TimeFormat): Clock => {
	const seconds = marketClock.now() / 1000
	return { time: formatClock(seconds, format), zone: zoneLabel(seconds, format.timezone) }
}

export const useClock = (format: TimeFormat): Clock => {
	const [, setTick] = useState(0)

	useEffect(() => {
		let timer = 0
		const schedule = () => {
			timer = window.setTimeout(
				() => {
					setTick((tick) => tick + 1)
					schedule()
				},
				1005 - (marketClock.now() % 1000),
			)
		}
		schedule()
		return () => window.clearTimeout(timer)
	}, [])

	return read(format)
}
