import { BROWSER_ZONE } from '../state/chart-settings'
import type { DateFormat } from '../state/chart-settings'

export type TimeFormat = {
	timezone: string
	dateFormat: DateFormat
	hours12: boolean
	weekday: boolean
}

export type TickKind = 'year' | 'month' | 'day' | 'time' | 'seconds'

type Fields = {
	year: string
	month: string
	monthIndex: string
	day: string
	weekday: string
	hour: number
	minute: string
	second: string
}

const formatters = new Map<string, Intl.DateTimeFormat>()

const zoneOf = (timezone: string): string | undefined =>
	timezone === BROWSER_ZONE ? undefined : timezone

const formatterFor = (timezone: string): Intl.DateTimeFormat => {
	const cached = formatters.get(timezone)
	if (cached) return cached
	const options: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: 'short',
		day: '2-digit',
		weekday: 'short',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23',
	}
	const zone = zoneOf(timezone)
	const created = (() => {
		try {
			return new Intl.DateTimeFormat('en-US', zone ? { ...options, timeZone: zone } : options)
		} catch {
			return new Intl.DateTimeFormat('en-US', options)
		}
	})()
	formatters.set(timezone, created)
	return created
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fieldsOf = (seconds: number, timezone: string): Fields => {
	const parts = new Map(
		formatterFor(timezone)
			.formatToParts(new Date(seconds * 1000))
			.map((part) => [part.type, part.value] as const),
	)
	const month = parts.get('month') ?? ''
	const monthIndex = MONTHS.indexOf(month)
	return {
		year: parts.get('year') ?? '',
		month,
		monthIndex: String(monthIndex + 1).padStart(2, '0'),
		day: parts.get('day') ?? '',
		weekday: parts.get('weekday') ?? '',
		hour: Number(parts.get('hour') ?? 0),
		minute: parts.get('minute') ?? '00',
		second: parts.get('second') ?? '00',
	}
}

const clock = (fields: Fields, hours12: boolean, withSeconds: boolean): string => {
	const tail = withSeconds ? `:${fields.second}` : ''
	if (!hours12) return `${String(fields.hour).padStart(2, '0')}:${fields.minute}${tail}`
	const suffix = fields.hour >= 12 ? 'PM' : 'AM'
	const hour = fields.hour % 12 === 0 ? 12 : fields.hour % 12
	return `${String(hour)}:${fields.minute}${tail} ${suffix}`
}

const date = (fields: Fields, format: DateFormat): string => {
	const short = fields.year.slice(-2)
	switch (format) {
		case 'isoDate':
			return `${fields.year}-${fields.monthIndex}-${fields.day}`
		case 'dmy':
			return `${fields.day}/${fields.monthIndex}/${fields.year}`
		case 'mdy':
			return `${fields.monthIndex}/${fields.day}/${fields.year}`
		default:
			return `${fields.day} ${fields.month} '${short}`
	}
}

export const formatCrosshairTime = (
	seconds: number,
	format: TimeFormat,
	withSeconds = false,
): string => {
	const fields = fieldsOf(seconds, format.timezone)
	const day = format.weekday
		? `${fields.weekday} ${date(fields, format.dateFormat)}`
		: date(fields, format.dateFormat)
	return `${day} ${clock(fields, format.hours12, withSeconds)}`
}

export const formatTick = (seconds: number, kind: TickKind, format: TimeFormat): string => {
	const fields = fieldsOf(seconds, format.timezone)
	switch (kind) {
		case 'year':
			return fields.year
		case 'month':
			return fields.month
		case 'day':
			return format.weekday ? `${fields.weekday} ${fields.day}` : fields.day
		case 'seconds':
			return clock(fields, format.hours12, true)
		default:
			return clock(fields, format.hours12, false)
	}
}

export const zoneOffsetSeconds = (seconds: number, timezone: string): number => {
	const fields = fieldsOf(seconds, timezone)
	const local = Date.UTC(
		Number(fields.year),
		Number(fields.monthIndex) - 1,
		Number(fields.day),
		fields.hour,
		Number(fields.minute),
		Number(fields.second),
	)
	return Math.round(local / 1000 - Math.floor(seconds))
}

const labelFormatters = new Map<string, Intl.DateTimeFormat>()
const labels = new Map<string, string>()

const labelFormatterFor = (timezone: string): Intl.DateTimeFormat => {
	const cached = labelFormatters.get(timezone)
	if (cached) return cached
	const zone = zoneOf(timezone)
	const created = (() => {
		try {
			return new Intl.DateTimeFormat('en-US', {
				...(zone ? { timeZone: zone } : {}),
				timeZoneName: 'shortOffset',
			})
		} catch {
			return new Intl.DateTimeFormat('en-US', { timeZoneName: 'shortOffset' })
		}
	})()
	labelFormatters.set(timezone, created)
	return created
}

export const zoneLabel = (seconds: number, timezone: string): string => {
	const key = `${timezone}|${Math.floor(seconds / 3600)}`
	const cached = labels.get(key)
	if (cached) return cached
	const parts = labelFormatterFor(timezone).formatToParts(new Date(seconds * 1000))
	const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT'
	const label = /^GMT(\+0)?$/.test(name) ? 'UTC' : name.replace('GMT', 'UTC')
	if (labels.size > 200) labels.clear()
	labels.set(key, label)
	return label
}

export const secondsSinceMidnight = (seconds: number, timezone: string): number => {
	const fields = fieldsOf(seconds, timezone)
	return fields.hour * 3600 + Number(fields.minute) * 60 + Number(fields.second)
}

export const formatClock = (seconds: number, format: TimeFormat): string =>
	clock(fieldsOf(seconds, format.timezone), format.hours12, true)

export const timezones = (): string[] => {
	try {
		return Intl.supportedValuesOf('timeZone')
	} catch {
		return []
	}
}

const pad = (value: number): string => String(value).padStart(2, '0')

export const formatCountdown = (remaining: number): string => {
	const total = Math.max(0, Math.floor(remaining))
	const hours = Math.floor(total / 3600)
	const minutes = Math.floor((total % 3600) / 60)
	const seconds = total % 60
	if (hours >= 24) return `${String(Math.floor(hours / 24))}d ${pad(hours % 24)}h`
	return hours > 0
		? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
		: `${pad(minutes)}:${pad(seconds)}`
}
