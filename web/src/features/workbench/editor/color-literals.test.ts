import { describe, expect, it } from 'vitest'

import { findColorLiterals, swatchOf, withPickedColor } from './color-literals'

describe('color literals', () => {
	it('finds six and eight digit colors only', () => {
		const found = findColorLiterals('a=#2962FF, b=#26A69A33 c=#12345 d=#2962FFZ', 10)
		expect(found.map((item) => item.text)).toEqual(['#2962FF', '#26A69A33'])
		expect(found[0]?.from).toBe(12)
	})

	it('keeps the transparency when a new color is picked', () => {
		expect(withPickedColor('#26A69A33', '#ff0000')).toBe('#FF000033')
		expect(withPickedColor('#26A69A', '#00ff00')).toBe('#00FF00')
		expect(swatchOf('#26A69A33')).toBe('#26A69A')
	})
})
