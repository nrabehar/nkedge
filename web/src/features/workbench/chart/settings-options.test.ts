import { TickMarkType } from 'lightweight-charts'
import type { Time } from 'lightweight-charts'
import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS, patchSettings } from '../state/chart-settings'

import {
	chartOptionsFrom,
	crosshairFormatter,
	tickFormatter,
	timeFormatOf,
} from './settings-options'
import { asTime, setTimeShift } from './time'

const AT = Date.UTC(2025, 8, 29, 14, 5, 0) / 1000

describe('chartOptionsFrom', () => {
	it('maps the canvas settings', () => {
		const settings = patchSettings(DEFAULT_SETTINGS, 'canvas', {
			vertGrid: false,
			textSize: 14,
			marginTop: 10,
			marginBottom: 8,
			marginRight: 25,
		})
		const options = chartOptionsFrom(settings)
		expect(options.grid?.vertLines?.visible).toBe(false)
		expect(options.grid?.horzLines?.visible).toBe(true)
		expect(options.layout?.fontSize).toBe(14)
		expect(options.rightPriceScale?.scaleMargins).toEqual({ top: 0.1, bottom: 0.08 })
		expect(options.timeScale?.rightOffset).toBe(25)
	})

	it('formats ticks and crosshair times in the chosen timezone', () => {
		let settings = patchSettings(DEFAULT_SETTINGS, 'symbol', { timezone: 'UTC' })
		settings = patchSettings(settings, 'scales', { hours12: true })
		expect(tickFormatter(settings)(AT as Time, TickMarkType.Time)).toBe('2:05 PM')
		expect(crosshairFormatter(settings)(AT as Time)).toBe("Mon 29 Sep '25 2:05 PM")
	})

	it('leaves business-day times to the default formatter', () => {
		expect(tickFormatter(DEFAULT_SETTINGS)('2025-09-29', TickMarkType.Time)).toBeNull()
	})
})

describe('timeFormatOf', () => {
	it('reads the format from the symbol and scales groups', () => {
		const settings = patchSettings(DEFAULT_SETTINGS, 'scales', { dayOfWeek: false })
		expect(timeFormatOf(settings)).toEqual({
			timezone: 'browser',
			dateFormat: 'dMonYy',
			hours12: false,
			weekday: false,
		})
	})

	it('reads shifted chart times back as real instants', () => {
		const settings = patchSettings(DEFAULT_SETTINGS, 'symbol', { timezone: 'UTC' })
		setTimeShift(10_800)
		try {
			expect(tickFormatter(settings)(asTime(AT), TickMarkType.Time)).toBe('14:05')
			expect(crosshairFormatter(settings)(asTime(AT))).toBe("Mon 29 Sep '25 14:05")
		} finally {
			setTimeShift(0)
		}
	})
})
