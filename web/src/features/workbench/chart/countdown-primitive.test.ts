import { describe, expect, it } from 'vitest'

import { contrastText } from './countdown-primitive'

describe('contrastText', () => {
	it('writes dark text on bright labels and light text on dark ones', () => {
		expect(contrastText('#00d6b0')).toBe('#000000')
		expect(contrastText('#08755f')).toBe('#ffffff')
		expect(contrastText('#d41a1e')).toBe('#ffffff')
	})

	it('falls back to light text when the colour is not a hex value', () => {
		expect(contrastText(undefined)).toBe('#ffffff')
		expect(contrastText('rgba(0, 0, 0, 0.5)')).toBe('#ffffff')
	})
})
