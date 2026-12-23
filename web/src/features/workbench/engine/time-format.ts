import { BROWSER_ZONE } from '../state/chart-settings'
import type { DateFormat } from '../state/chart-settings'

import { displayLocale } from './format'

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
	period: string
	hour: number
	minute: string
	second: string
}

const formatters = new Map<string, Intl.DateTimeFormat>()

const zoneOf = (timezone: string): string | undefined =>
	timezone === BROWSER_ZONE ? undefined : timezone

const cachedFormat = (
	locale: string,
	timezone: string,
	options: Intl.DateTimeFormatOptions,
	kind: string,
): Intl.DateTimeFormat => {
	const key = `${kind}|${locale}|${timezone}`
	const cached = formatters.get(key)
	if (cached) return cached
	const zone = zoneOf(timezone)
	const created = (() => {
		try {
			return new Intl.DateTimeFormat(locale, zone ? { ...options, timeZone: zone } : options)
		} catch {
			return new Intl.DateTimeFormat(locale, options)
		}
	})()
	formatters.set(key, created)
	return created
}

const NUMERIC: Intl.DateTimeFormatOptions = {
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit',
	hourCycle: 'h23',
	numberingSystem: 'latn',
}

const NAMES: Intl.DateTimeFormatOptions = {
	month: 'short',
	weekday: 'short',
	hour: 'numeric',
	hourCycle: 'h12',
}

const partsOf = (format: Intl.DateTimeFormat, date: Date): Map<string, string> =>
	new Map(format.formatToParts(date).map((part) => [part.type, part.value] as const))

const fieldsOf = (seconds: number, timezone: string): Fields => {
	const date = new Date(seconds * 1000)
	const locale = displayLocale()
	const numbers = partsOf(cachedFormat(locale, timezone, NUMERIC, 'numeric'), date)
	const names = partsOf(cachedFormat(locale, timezone, NAMES, 'names'), date)
	return {
		year: numbers.get('year') ?? '',
		month: names.get('month') ?? '',
		monthIndex: numbers.get('month') ?? '01',
		day: numbers.get('day') ?? '',
		weekday: names.get('weekday') ?? '',
		period: names.get('dayPeriod') ?? '',
		hour: Number(numbers.get('hour') ?? 0),
		minute: numbers.get('minute') ?? '00',
		second: numbers.get('second') ?? '00',
	}
}

const clock = (fields: Fields, hours12: boolean, withSeconds: boolean): string => {
	const tail = withSeconds ? `:${fields.second}` : ''
	if (!hours12) return `${String(fields.hour).padStart(2, '0')}:${fields.minute}${tail}`
	const hour = fields.hour % 12 === 0 ? 12 : fields.hour % 12
	return `${String(hour)}:${fields.minute}${tail} ${fields.period}`.trimEnd()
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

const labels = new Map<string, string>()

const labelFormatterFor = (timezone: string): Intl.DateTimeFormat =>
	cachedFormat(
		displayLocale(),
		timezone,
		{ timeZoneName: 'shortOffset', numberingSystem: 'latn' },
		'zone',
	)

export const zoneLabel = (seconds: number, timezone: string): string => {
	const key = `${displayLocale()}|${timezone}|${Math.floor(seconds / 3600)}`
	const cached = labels.get(key)
	if (cached) return cached
	const parts = labelFormatterFor(timezone).formatToParts(new Date(seconds * 1000))
	const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? ''
	const offset = /(?:GMT|UTC)([+-][\d:]+)?$/.exec(name)
	const label = offset ? `UTC${offset[1] && offset[1] !== '+0' ? offset[1] : ''}` : name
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
