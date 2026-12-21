import { useEffect, useState } from 'react'

import { formatClock, zoneLabel } from '../engine/time-format'
import type { TimeFormat } from '../engine/time-format'

export type Clock = { time: string; zone: string }

const read = (format: TimeFormat): Clock => {
	const seconds = Date.now() / 1000
	return { time: formatClock(seconds, format), zone: zoneLabel(seconds, format.timezone) }
}

export const useClock = (format: TimeFormat): Clock => {
	const [, setTick] = useState(0)

	useEffect(() => {
		const timer = window.setInterval(() => setTick((tick) => tick + 1), 1000)
		return () => window.clearInterval(timer)
	}, [])

	return read(format)
}
