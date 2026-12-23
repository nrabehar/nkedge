import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS, parseSettings, patchSettings, resetGroup } from './chart-settings'

describe('parseSettings', () => {
	it('fills every missing value with its default', () => {
		expect(parseSettings({})).toEqual(DEFAULT_SETTINGS)
		expect(parseSettings({ canvas: { vertGrid: false } }).canvas).toEqual({
			...DEFAULT_SETTINGS.canvas,
			vertGrid: false,
		})
	})

	it('falls back to the defaults when the stored value is invalid', () => {
		expect(parseSettings({ canvas: { textSize: 500 } })).toEqual(DEFAULT_SETTINGS)
		expect(parseSettings('nonsense')).toEqual(DEFAULT_SETTINGS)
	})

	it('keeps the legacy look by default', () => {
		expect(DEFAULT_SETTINGS.statusLine.buySell).toBe(true)
		expect(DEFAULT_SETTINGS.symbol.precision).toBeNull()
		expect(DEFAULT_SETTINGS.canvas.marginTop).toBe(20)
	})

	it('reveals the navigation on hover and pulses on new prices by default', () => {
		expect(DEFAULT_SETTINGS.canvas.navigation).toBe('hover')
		expect(DEFAULT_SETTINGS.canvas.livePulse).toBe(true)
	})
})

describe('patchSettings and resetGroup', () => {
	it('changes one field of one group only', () => {
		const next = patchSettings(DEFAULT_SETTINGS, 'symbol', { precision: 3 })
		expect(next.symbol.precision).toBe(3)
		expect(next.symbol.body).toBe(true)
		expect(next.canvas).toBe(DEFAULT_SETTINGS.canvas)
	})

	it('restores a group to its defaults', () => {
		const changed = patchSettings(DEFAULT_SETTINGS, 'scales', {
			countdown: false,
			hours12: true,
		})
		expect(resetGroup(changed, 'scales').scales).toEqual(DEFAULT_SETTINGS.scales)
	})
})
