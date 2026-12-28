import type { Profile } from '../api/schemas'

const HOUR_MS = 3_600_000

export type LocalHour = { hour: number; range: number | null; cases: number; current: boolean }

export const localHours = (hours: Profile['hours'], now: number): LocalHour[] => {
	const start = Math.floor(now / 86_400_000) * 86_400_000
	const current = new Date(now).getUTCHours()
	return hours
		.map(({ hour, range, cases }) => ({
			hour: new Date(start + hour * HOUR_MS).getHours(),
			range,
			cases,
			current: hour === current,
		}))
		.toSorted((a, b) => a.hour - b.hour)
}

const WINDOW = 3

export const liveliest = (hours: readonly LocalHour[]): { from: number; to: number } | null => {
	if (hours.filter(({ range }) => range !== null).length < WINDOW * 2) return null
	const score = (start: number) =>
		Array.from(
			{ length: WINDOW },
			(_, index) => hours[(start + index) % hours.length]?.range ?? 0,
		).reduce((sum, range) => sum + range, 0)
	const best = hours.reduce((top, _, index) => (score(index) > score(top) ? index : top), 0)
	const from = hours[best]?.hour ?? 0
	return { from, to: (from + WINDOW) % 24 }
}

export const hourText = (hour: number): string => `${String(hour).padStart(2, '0')}:00`
