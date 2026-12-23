import { describe, expect, it } from 'vitest'

import { onCandle } from './lens-reach'

describe('onCandle', () => {
	const candle = { x: 10, pane: 0, top: 100, bottom: 140 }

	it('accepts the cursor over the candle or within the reach around it', () => {
		expect(onCandle({ ...candle, y: 120 }, 0)).toBe(true)
		expect(onCandle({ ...candle, y: 90 }, 12)).toBe(true)
		expect(onCandle({ ...candle, y: 152 }, 12)).toBe(true)
	})

	it('rejects the cursor far from the candle or past the last bar', () => {
		expect(onCandle({ ...candle, y: 20 }, 12)).toBe(false)
		expect(onCandle({ ...candle, y: 153 }, 12)).toBe(false)
		expect(onCandle({ x: 10, y: 120, pane: 0 }, 12)).toBe(false)
	})
})
