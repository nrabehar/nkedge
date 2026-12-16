import { useEffect, useState } from 'react'

export type Clock = { time: string; zone: string }

const read = (): Clock => {
	const now = new Date()
	const offset = -now.getTimezoneOffset()
	const sign = offset >= 0 ? '+' : '-'
	const hours = Math.floor(Math.abs(offset) / 60)
	const minutes = Math.abs(offset) % 60
	const zone = `UTC${sign}${String(hours)}${minutes === 0 ? '' : `:${String(minutes).padStart(2, '0')}`}`
	return { time: now.toLocaleTimeString('en-GB'), zone }
}

export const useClock = (): Clock => {
	const [clock, setClock] = useState(read)

	useEffect(() => {
		const timer = window.setInterval(() => setClock(read()), 1000)
		return () => window.clearInterval(timer)
	}, [])

	return clock
}
