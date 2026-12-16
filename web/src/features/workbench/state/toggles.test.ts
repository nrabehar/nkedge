import { describe, expect, it } from 'vitest'

import { toggleDrawingOption, togglePanel } from './toggles'
import { DEFAULT_STATE } from './workbench-state'

describe('toggles', () => {
	it('flips one panel and keeps the others', () => {
		const next = togglePanel(DEFAULT_STATE, 'tester')
		expect(next.panels.tester).toBe(true)
		expect(next.panels.watchlist).toBe(DEFAULT_STATE.panels.watchlist)
		expect(togglePanel(next, 'tester').panels.tester).toBe(false)
	})
	it('flips one drawing option', () => {
		const next = toggleDrawingOption(DEFAULT_STATE, 'magnet')
		expect(next.drawingOptions).toEqual({ magnet: true, hidden: false })
	})
})
