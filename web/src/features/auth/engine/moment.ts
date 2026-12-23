import { formatDateTime } from '$/format-date'

export const formatMoment = (value: Date): string => formatDateTime(value.toISOString())

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	['year', 365 * 24 * 3600],
	['month', 30 * 24 * 3600],
	['week', 7 * 24 * 3600],
	['day', 24 * 3600],
	['hour', 3600],
	['minute', 60],
]

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export const formatRelative = (value: Date, now: number): string => {
	const seconds = Math.round((value.getTime() - now) / 1000)
	for (const [unit, size] of UNITS) {
		if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
	}
	return relative.format(0, 'minute')
}
