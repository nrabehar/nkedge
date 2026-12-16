import type { InstrumentDetails } from '../api/chart-api'

const DAY_CODES: readonly string[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const REFERENCE_MONDAY = Date.UTC(2024, 0, 1)
const DAY_MS = 86_400_000

export type HoursLine = { days: string; ranges: string }

const dayName = (code: string, locale: string): string => {
	const index = DAY_CODES.indexOf(code)
	return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
		new Date(REFERENCE_MONDAY + Math.max(0, index) * DAY_MS),
	)
}

export const hoursLines = (
	sessions: InstrumentDetails['sessions'],
	locale: string,
): HoursLine[] => {
	const lines: { codes: string[]; ranges: string }[] = []
	for (const session of sessions) {
		const ranges = session.ranges.map((range) => range.replace(/\s*-\s*/, '–')).join(', ')
		const last = lines.at(-1)
		const previous = last?.codes.at(-1)
		const consecutive =
			previous !== undefined &&
			DAY_CODES.indexOf(session.day) === DAY_CODES.indexOf(previous) + 1
		if (last && last.ranges === ranges && consecutive) last.codes.push(session.day)
		else lines.push({ codes: [session.day], ranges })
	}
	return lines.map(({ codes, ranges }) => {
		const first = codes[0] ?? ''
		const end = codes.at(-1) ?? first
		return {
			days:
				codes.length === 1
					? dayName(first, locale)
					: `${dayName(first, locale)} – ${dayName(end, locale)}`,
			ranges,
		}
	})
}
