import { describe, expect, it } from 'vitest'

import { paceOptions, paceText } from './pace'

describe('collection pace', () => {
	it('reads as plain time', () => {
		expect(paceText(60)).toBe('1 minute')
		expect(paceText(21_600)).toBe('6 hours')
		expect(paceText(90)).toBe('90 seconds')
	})

	it('always offers the recommended and the saved pace', () => {
		expect(paceOptions(1200, 45)).toEqual(expect.arrayContaining([45, 1200]))
		expect(paceOptions(60, 60).filter((pace) => pace === 60)).toHaveLength(1)
	})
})
