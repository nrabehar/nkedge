import { describe, expect, it } from 'vitest'

import { safeReturnPath } from './return-path'

describe('safeReturnPath', () => {
	it('keeps local paths with their query', () => {
		expect(safeReturnPath('/chart?symbol=EURUSD')).toBe('/chart?symbol=EURUSD')
	})

	it('refuses anything that could leave the site', () => {
		for (const value of [
			'//evil.example',
			'https://evil.example',
			'/\\evil',
			'/a\u0000b',
			42,
		]) {
			expect(safeReturnPath(value)).toBe('/')
		}
	})

	it('never returns to the sign-in page itself', () => {
		expect(safeReturnPath('/login?return_to=/admin')).toBe('/')
		expect(safeReturnPath('/login')).toBe('/')
		expect(safeReturnPath('/invite/nki_abc')).toBe('/invite/nki_abc')
	})
})
