const HOUR = 60
const DAY = 24 * HOUR
const MONTH = 30.44 * DAY
const YEAR = 365.25 * DAY

const counted = (value: number, unit: string): string => `${value} ${unit}${value === 1 ? '' : 's'}`

export const durationName = (minutes: number): string => {
	if (minutes < 90) return counted(Math.max(1, Math.round(minutes)), 'minute')
	if (minutes < 2 * DAY) return counted(Math.round(minutes / HOUR), 'hour')
	if (minutes < 60 * DAY) return counted(Math.round(minutes / DAY), 'day')
	if (minutes < 2 * YEAR) return counted(Math.round(minutes / MONTH), 'month')
	return `${(minutes / YEAR).toFixed(1).replace('.0', '')} years`
}

export const minutesBetween = (from: string, to: string): number =>
	Math.max(0, (Date.parse(to) - Date.parse(from)) / 60_000)
