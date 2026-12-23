import { describe, expect, it } from 'vitest'

import {
	formatClock,
	formatCountdown,
	formatCrosshairTime,
	formatTick,
	zoneLabel,
	zoneOffsetSeconds,
} from './time-format'
import type { TimeFormat } from './time-format'
import { setNumberLocale } from './format'

const base: TimeFormat = { timezone: 'UTC', dateFormat: 'dMonYy', hours12: false, weekday: true }
const AT = Date.UTC(2025, 8, 29, 14, 5, 9) / 1000

describe('formatCrosshairTime', () => {
	it('adds the weekday and a 24 hour clock', () => {
		expect(formatCrosshairTime(AT, base)).toBe("Mon 29 Sep '25 14:05")
	})

	it('drops the weekday on request', () => {
		expect(formatCrosshairTime(AT, { ...base, weekday: false })).toBe("29 Sep '25 14:05")
	})

	it('supports a 12 hour clock', () => {
		expect(formatCrosshairTime(AT, { ...base, hours12: true })).toBe("Mon 29 Sep '25 2:05 PM")
	})

	it('shifts to the chosen timezone', () => {
		expect(formatCrosshairTime(AT, { ...base, timezone: 'Africa/Nairobi' })).toBe(
			"Mon 29 Sep '25 17:05",
		)
	})

	it('writes numeric dates', () => {
		expect(formatCrosshairTime(AT, { ...base, dateFormat: 'isoDate' })).toBe(
			'Mon 2025-09-29 14:05',
		)
		expect(formatCrosshairTime(AT, { ...base, dateFormat: 'dmy' })).toBe('Mon 29/09/2025 14:05')
		expect(formatCrosshairTime(AT, { ...base, dateFormat: 'mdy' })).toBe('Mon 09/29/2025 14:05')
	})

	it('falls back to the browser zone for an unknown timezone', () => {
		expect(formatCrosshairTime(AT, { ...base, timezone: 'Nowhere/Land' })).toMatch(/29 Sep '25/)
	})
})

describe('formatTick', () => {
	it('labels each tick kind', () => {
		expect(formatTick(AT, 'year', base)).toBe('2025')
		expect(formatTick(AT, 'month', base)).toBe('Sep')
		expect(formatTick(AT, 'day', base)).toBe('Mon 29')
		expect(formatTick(AT, 'day', { ...base, weekday: false })).toBe('29')
		expect(formatTick(AT, 'time', base)).toBe('14:05')
		expect(formatTick(AT, 'seconds', base)).toBe('14:05:09')
	})

	it('writes midnight as 12 AM in a 12 hour clock', () => {
		const midnight = Date.UTC(2025, 8, 29, 0, 0, 0) / 1000
		expect(formatTick(midnight, 'time', { ...base, hours12: true })).toBe('12:00 AM')
	})
})

describe('zone and clock', () => {
	it('names the offset', () => {
		expect(zoneLabel(AT, 'UTC')).toBe('UTC')
		expect(zoneLabel(AT, 'Africa/Nairobi')).toBe('UTC+3')
	})

	it('formats the clock with seconds', () => {
		expect(formatClock(AT, base)).toBe('14:05:09')
	})
})

describe('formatCountdown', () => {
	it('uses minutes and seconds under an hour', () => {
		expect(formatCountdown(65)).toBe('01:05')
	})

	it('adds hours', () => {
		expect(formatCountdown(3 * 3600 + 7 * 60 + 5)).toBe('03:07:05')
	})

	it('switches to days for long bars', () => {
		expect(formatCountdown(3 * 86400 + 5 * 3600)).toBe('3d 05h')
	})

	it('never goes negative', () => {
		expect(formatCountdown(-4)).toBe('00:00')
	})
})

describe('zoneOffsetSeconds', () => {
	it('gives the offset of a zone at an instant', () => {
		expect(zoneOffsetSeconds(AT, 'UTC')).toBe(0)
		expect(zoneOffsetSeconds(AT, 'Indian/Antananarivo')).toBe(10_800)
		expect(zoneOffsetSeconds(AT, 'America/New_York')).toBe(-14_400)
		expect(zoneOffsetSeconds(Date.UTC(2025, 0, 15) / 1000, 'America/New_York')).toBe(-18_000)
	})
})

describe('dates in the chosen language', () => {
	const utc: TimeFormat = { timezone: 'UTC', dateFormat: 'dMonYy', hours12: false, weekday: true }
	const at = Date.UTC(2026, 11, 23, 14, 5, 0) / 1000

	it('names months and days in that language', () => {
		setNumberLocale('fr-FR')
		expect(formatTick(at, 'month', utc)).toBe('déc.')
		expect(formatCrosshairTime(at, utc)).toBe("mer. 23 déc. '26 14:05")
		setNumberLocale('en-US')
		expect(formatCrosshairTime(at, utc)).toBe("Wed 23 Dec '26 14:05")
	})

	it('keeps numeric dates and the zone offset readable', () => {
		setNumberLocale('de-DE')
		expect(formatCrosshairTime(at, { ...utc, dateFormat: 'isoDate', weekday: false })).toBe(
			'2026-12-23 14:05',
		)
		expect(zoneLabel(at, 'UTC')).toBe('UTC')
		setNumberLocale('en-US')
	})
})
