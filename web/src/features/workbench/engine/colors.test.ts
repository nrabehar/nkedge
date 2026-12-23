import { describe, expect, it } from 'vitest'

import { cssToRgba, fadeRgba, rgbaToCss, rgbaToHex } from './colors'

describe('colors', () => {
	it('formats opaque and translucent colors', () => {
		expect(rgbaToCss(0x2962ffff)).toBe('rgb(41, 98, 255)')
		expect(rgbaToCss(0x2962ff80)).toBe('rgba(41, 98, 255, 0.502)')
	})

	it('round-trips hexadecimal colors', () => {
		expect(cssToRgba('#2962ff')).toBe(0x2962ffff)
		expect(cssToRgba('#2962ff80')).toBe(0x2962ff80)
		expect(rgbaToHex(0x2962ff80)).toBe('#2962ff')
		expect(cssToRgba('nope')).toBe(0x000000ff)
	})
})

describe('fadeRgba', () => {
	it('scales only the opacity', () => {
		expect(fadeRgba(0xe62828ff, 0.5)).toBe('rgba(230, 40, 40, 0.502)')
		expect(fadeRgba(0xe62828ff, 2)).toBe('rgb(230, 40, 40)')
	})
})
