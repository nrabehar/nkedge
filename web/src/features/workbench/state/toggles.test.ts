import { describe, expect, it } from 'vitest'

import {
	closeOtherPanels,
	invertScale,
	resetScale,
	toggleDrawingOption,
	toggleFavorite,
	togglePanel,
	toggleScaleMode,
} from './toggles'
import { DEFAULT_STATE } from './workbench-state'

describe('toggles', () => {
	it('flips one panel and keeps the others', () => {
		const next = togglePanel(DEFAULT_STATE, 'tester')
		expect(next.panels.tester).toBe(true)
		expect(next.panels.watchlist).toBe(DEFAULT_STATE.panels.watchlist)
		expect(togglePanel(next, 'tester').panels.tester).toBe(false)
	})
	it('leaves only one panel open on a small screen', () => {
		const busy = togglePanel(togglePanel(DEFAULT_STATE, 'tester'), 'data')
		const { panels } = closeOtherPanels(busy, 'data')
		expect(Object.entries(panels).filter(([, open]) => open)).toEqual([['data', true]])
	})
	it('flips one drawing option', () => {
		const next = toggleDrawingOption(DEFAULT_STATE, 'magnet')
		expect(next.drawingOptions).toMatchObject({ magnet: true, hidden: false })
	})
	it('toggles a scale mode back to normal', () => {
		const percent = toggleScaleMode(DEFAULT_STATE, 'percent')
		expect(percent.scale).toBe('percent')
		expect(toggleScaleMode(percent, 'percent').scale).toBe('normal')
		expect(toggleScaleMode(percent, 'log').scale).toBe('log')
	})
	it('inverts the scale and restores auto-fit', () => {
		const inverted = invertScale(DEFAULT_STATE)
		expect(inverted.scaleOptions.invert).toBe(true)
		const manual = { ...inverted, scaleOptions: { ...inverted.scaleOptions, auto: false } }
		expect(resetScale(manual).scaleOptions).toEqual({ auto: true, invert: true })
	})
	it('adds and removes a favorite tool', () => {
		const added = toggleFavorite(DEFAULT_STATE, 'builtin:tool:trend')
		expect(added.favorites).toEqual(['builtin:tool:trend'])
		expect(toggleFavorite(added, 'builtin:tool:trend').favorites).toEqual([])
	})
})
