import { zoneOffsetSeconds } from './time-format'

export const SESSIONS = [
	{ id: 'tokyo', timezone: 'Asia/Tokyo', opens: 9, closes: 18 },
	{ id: 'london', timezone: 'Europe/London', opens: 8, closes: 17 },
	{ id: 'newYork', timezone: 'America/New_York', opens: 8, closes: 17 },
] as const

export type SessionId = (typeof SESSIONS)[number]['id']
export type SessionBand = { id: SessionId; from: number; to: number }

const HOUR = 3600
const DAY = 24 * HOUR
export const LONGEST_SESSION_STEP = HOUR

const offsets = new Map<string, number>()

const offsetAt = (time: number, timezone: string): number => {
	const key = `${timezone}|${String(Math.floor(time / DAY))}`
	const known = offsets.get(key)
	if (known !== undefined) return known
	const offset = zoneOffsetSeconds(time, timezone)
	if (offsets.size > 5000) offsets.clear()
	offsets.set(key, offset)
	return offset
}

export const sessionBands = (times: readonly number[], step: number): SessionBand[] => {
	if (step > LONGEST_SESSION_STEP) return []
	return SESSIONS.flatMap(({ id, timezone, opens, closes }) => {
		const bands: SessionBand[] = []
		let current: SessionBand | undefined
		times.forEach((time, index) => {
			const local = (time + offsetAt(time, timezone)) % DAY
			const inside = local >= opens * HOUR && local < closes * HOUR
			if (!inside) {
				current = undefined
				return
			}
			const previous = times[index - 1]
			if (current && previous !== undefined && time - previous < DAY / 2) {
				current.to = index
				return
			}
			current = { id, from: index, to: index }
			bands.push(current)
		})
		return bands
	})
}
